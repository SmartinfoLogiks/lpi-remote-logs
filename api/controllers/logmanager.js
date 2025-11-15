//Logs Manager - manage all the connected logs and matches to appropriate log db

const { MongoClient } = require('mongodb');

//const AVBL_LOGGERS= {};
const LOGS = {};

module.exports = {
    initialize: function() {
        try {
            const LOGGERS = require(process.env.ROOT_PATH+"/api/loggers.json");
            CONFIG.logkeys = LOGGERS.logkeys;
        } catch(e) {
            console.log("Error Loading Loggers", e.message);
            CONFIG.logkeys = {};
        }

        printObj(`LogManager Initalized with ${Object.keys(CONFIG.logkeys).length} Connectors`, "sky");
    },

    loadConnection: function(logID, clientIP, callback) {
        if(CONFIG.logkeys[logID]==null) {
            callback(false, "Unidentied Log Connector");
            return;
        }
        const logObject = CONFIG.logkeys[logID];

        if(LOGS[logID]==null) {
            LOGS[logID] = {
                "data": logObject,
                "socks": [],
                "dbcon": false,
            };
        }

        if(!LOGS[logID].dbcon) {
            if(logObject.logdb!=null) {
                connectDB(logID, logObject.logdb, function(dbConnector) {
                    if(!dbConnector) {
                        printObj(`LogDB connector failed for ${logID}`, "red");
                    }
                    LOGS[logID].dbcon = dbConnector;

                    callback(logObject);
                });
            } else {
                callback(logObject);
            }
        } else {
            callback(logObject);
        }
    },

    validateConnection: function(logID, authKey, clientIP, sockID, callback) {
        // console.log("XXXX", logID, authKey, CONFIG.logkeys);

        if(CONFIG.logkeys[logID]==null) {
            callback(false, "Unidentied Log Connector");
            return;
        }
        const logObject = CONFIG.logkeys[logID];

        if(logObject['auth-key']!=null && logObject['auth-key']!=authKey) {
            callback(false, "Unauthorised Log Connector (2)");
            return;
        }
        if(logObject['whitelisted_ip']!=null && logObject['whitelisted_ip'].length>0 && logObject['whitelisted_ip'].indexOf(clientIP)<0) {
            callback(false, "Whitelisting required for proceeding");
            return;
        }
        logObject["logid"] = logID;

        if(LOGS[logID]==null) {
            LOGS[logID] = {
                "data": logObject,
                "socks": [sockID],
                "dbcon": false,
            };
        } else {
            LOGS[logID].socks.push(sockID);
        }
        if(!LOGS[logID].dbcon) {
            if(logObject.logdb!=null) {
                connectDB(logID, logObject.logdb, function(dbConnector) {
                    if(!dbConnector) {
                        printObj(`LogDB connector failed for ${logID}`, "red");
                    }
                    LOGS[logID].dbcon = dbConnector;
    
                    callback(logObject);
                });
            } else {
                callback(logObject);
            }
        } else {
            callback(logObject);
        }
    },

    stats: function(logID) {
        if(!LOGS[logID]) return false;
        else {
            var tempObj = _.extend({}, LOGS[logID]);
            
            delete tempObj['dbcon'];
            delete tempObj['data']['auth-key'];

            return tempObj;
        }
    },

    disconnect: function(logID, sockID) {
        if(LOGS[logID]!=null && LOGS[logID].dbcon) {
            disconnectDB(LOGS[logID].dbcon, LOGS[logID].data.logdb);
        }
        var sockIndex = LOGS[logID]['socks'].indexOf(sockID);
        if(sockIndex>=0) {
            delete LOGS[logID]['socks'][sockIndex];
        }
    },

    logData: function(logID, logKey, logLevel, logData, callback) {
        console.log("logData", logID, logKey, logLevel, logData, LOGS);
        if(LOGS[logID]==null || !LOGS[logID].dbcon) {
            callback(false, "Required LogID not found");
            return;
        }
        if(LOGS[logID].data.validate) {
            let vStatus = validateRule(logData, LOGS[logID].data.validate);

            if (!vStatus.status) {
                callback(false, "Input Validation Failed", vStatus.errors);
                return;
            }
        }
        logData = updateLogPacket(_.extend({
            log_key: logKey,
            log_level: logLevel,
        }, logData), LOGS[logID].data);

        // console.log("XXX", LOGS[logID], logData, LOGS[logID].data.logdb);
        if(LOGS[logID]!=null && LOGS[logID].dbcon) {
            insertDBRecord(LOGS[logID].dbcon, LOGS[logID].data.logdb.type, logData, callback);
        } else {
            callback({"status": "success", "logid": 0});
        }
    },

    updateLog: function(logID, logKey, logUID, logData, callback) {
        //console.log("XXX", logID, logUID, logData, LOGS);
        if(LOGS[logID]==null || !LOGS[logID].dbcon) {
            callback(false, "Required LogID not found");
            return;
        }
        logData = updateLogPacket(_.extend({
            log_key: logKey,
            "updated_on": moment().format("Y-M-D HH:mm:ss")
        }, logData), LOGS[logID].data);

        // console.log("XXX", LOGS[logID], logData, LOGS[logID].data.logdb);
        if(LOGS[logID]!=null && LOGS[logID].dbcon) {
            updateDBRecord(LOGS[logID].dbcon, LOGS[logID].data.logdb.type, logUID, logData, callback);
        } else {
            callback({"status": "success", "logid": 0});
        }
    },
}

async function insertDBRecord(dbCon, dbType, logData, callback) {
    // console.log("insertDBRecord", dbCon, dbType, logData);
    
    switch(dbType) {
        case "mongodb":
            try {
                const collection = dbCon.collection(logData.log_key);
                const result = await collection.insertOne(logData);
                // console.log(`Document inserted with _id: ${result.insertedId}`);

                callback(result.insertedId);
            } catch(e) {
                console.log(e);
                callback(false, "Error Insert Log Record");
            }
            break;
        default:
            callback(0);
    }
}

async function updateDBRecord(dbCon, dbType, logUID, logData, callback) {
    if(!logUID) {
        callback(0);
        return;
    }
    switch(dbType) {
        case "mongodb":
            try {
                const collection = dbCon.collection(logData.log_key);
                const result = await collection.updateOne({
                    loguid: logUID
                }, {"$set": logData});
                // console.log(`Document inserted with _id: ${result.insertedId}`);
                
                callback(logUID);
            } catch(e) {
                console.log(e);
                callback(false, "Error Insert Log Record");
            }
            break;
        default:
            callback(0);
    }
}

async function connectDB(logID, dbConfig, callback) {
    switch(dbConfig.type) {
        case "mongodb":
            const client = new MongoClient(dbConfig.uri, { 
                // useNewUrlParser: true, useUnifiedTopology: true
             });
            await client.connect();
            const db = client.db(dbConfig.dbname);

            printObj(`Connected to MongoDB - ${logID}/${dbConfig.dbname}`, "yellow");
            
            callback(db);
            break;
        default:
            callback(false, "Not Supported");
    }
}

function disconnectDB(dbCon, dbConfig) {
    switch(dbConfig.type) {
        case "mongodb":
            dbCon.client.close();
            break;
    }
}

function updateLogPacket(logData, logConfig) {
    logData.timestamp = moment().format("Y-M-D HH:mm:ss");

    if(!logConfig.defaultData) logConfig.defaultData = {};

    logData = _.extend({}, logConfig.defaultData, logData);

    return logData;
}