//Logs Manager - manage all the connected logs and matches to appropriate log db

const { MongoClient } = require('mongodb');
const mysql = require('mysql2/promise');

//const AVBL_LOGGERS= {};
const LOGS = {};
var MYSQL_TABLES = {};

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
            log_uid: UNIQUEID.generate(),
            log_key: logKey,
            log_level: logLevel,
            "created_on": moment().format("Y-M-D HH:mm:ss")
        }, logData), LOGS[logID].data);

        if(logData.logKey) delete logData.logKey;
        if(logData.loglevel) delete logData.loglevel;
        if(logData.logkey) delete logData.logkey;

        // console.log("XXX", LOGS[logID], logData, LOGS[logID].data.logdb);
        if(LOGS[logID]!=null && LOGS[logID].dbcon) {
            insertDBRecord(logID, LOGS[logID].dbcon, LOGS[logID].data.logdb.type, logData, callback, LOGS[logID].data.logdb);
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
            log_level: logData.loglevel || "info",
            "edited_on": moment().format("Y-M-D HH:mm:ss")
        }, logData), LOGS[logID].data);

        if(logData.logKey) delete logData.logKey;
        if(logData.loglevel) delete logData.loglevel;
        if(logData.logkey) delete logData.logkey;
        if(logData.loguid) delete logData.loguid;

        // console.log("XXX", LOGS[logID], logData, LOGS[logID].data.logdb);
        if(LOGS[logID]!=null && LOGS[logID].dbcon) {
            updateDBRecord(logID, LOGS[logID].dbcon, LOGS[logID].data.logdb.type, logUID, logData, callback, LOGS[logID].data.logdb);
        } else {
            callback({"status": "success", "logid": 0});
        }
    },
}

async function insertDBRecord(logID, dbCon, dbType, logData, callback, logDBConfig = {}) {
    // console.log("insertDBRecord", dbCon, dbType, logData);
    
    switch(dbType) {
        case "mongodb":
            try {
                const collection = dbCon.collection(logData.log_key);
                const result = await collection.insertOne(logData);
                // console.log(`Document inserted with _id: ${result.insertedId}`);

                // callback(result.insertedId);
                callback(logData.log_uid);
            } catch(e) {
                console.error(e);
                callback(false, "Error Insert Log Record");
            }
            break;
        case "mysql":
            try {
                var dbTable = `log_${logData.log_key}`;

                // Check if table exists for given logData.log_key else create one else use default

                // MYSQL_TABLES
                if(!MYSQL_TABLES[logID]) MYSQL_TABLES[logID] = [];

                if(!MYSQL_TABLES[logID].includes(dbTable)) {
                    const [results, fields] = await dbCon.query("SHOW TABLES");
                    MYSQL_TABLES[logID] = results.map(a=>a[fields[0].name]);

                    if(!MYSQL_TABLES[logID].includes(dbTable)) {
                        await generateMySQLLogTable(dbTable, dbCon);

                        const [results1, fields1] = await dbCon.query("SHOW TABLES");
                        MYSQL_TABLES[logID] = results1.map(a=>a[fields[0].name]);

                        if(!MYSQL_TABLES[logID].includes(dbTable)) {
                            console.log("Error creating Log Table, check database");
                            callback(false, "Error creating Log Table, check database");
                            return;
                        }
                    }
                }

                var cols = [];
                var quest = [];
                var vals = [];
                var json_data = {};
                _.each(logData, function(a,b) {
                    if(["log_id", "log_uid","log_key","log_level","logkey","loglevel","timestamp", "created_on", "edited_on"].indexOf(b)>=0) {
                        cols.push(b);
                        vals.push(a);
                        quest.push("?");
                    } else {
                        json_data[b] = a;
                    }
                });
                cols.push("json_data");
                vals.push(JSON.stringify(json_data));
                quest.push("?");


                var sql = "INSERT INTO "+dbTable+" ("+cols.join(",")+") VALUES ("+quest.join(",")+")";

                const [results1, fields1, error] = await dbCon.query(sql, vals);
                callback(logData.log_uid);
            } catch(e) {
                console.error(e);
                callback(false, "Error Insert Log Record");
            }
            break;
        default:
            callback(0);
    }
}

async function updateDBRecord(logID, dbCon, dbType, logUID, logData, callback, logDBConfig = {}) {
    if(!logUID) {
        callback(0);
        return;
    }
    switch(dbType) {
        case "mongodb":
            try {
                const collection = dbCon.collection(logData.log_key);
                const result = await collection.updateOne({
                    log_uid: logUID
                }, {"$set": logData});
                // console.log(`Document inserted with _id: ${result.insertedId}`);
                
                callback(logUID);
            } catch(e) {
                console.error(e);
                callback(false, "Error Insert Log Record");
            }
            break;
        case "mysql":
            try {
                var dbTable = `log_${logData.log_key}`;

                var fData = [];
                var vals = [];
                var sqlWhere = [];
                var json_data = {};
                _.each(logData, function(a,b) {
                    if(["log_id", "log_uid","log_key","log_level","logkey","loglevel","timestamp", "created_on", "edited_on"].indexOf(b)>=0) {
                        fData.push(b+"=?");
                        vals.push(a);
                    } else {
                        json_data[b] = a;
                    }
                });
                if(json_data && Object.keys(json_data).length>0) {
                    fData.push("json_data=?");
                    vals.push(JSON.stringify(json_data));    
                }

                sqlWhere.push(`log_uid='${logUID}'`);

                var sql = "UPDATE "+dbTable+" SET "+fData.join(",")+" WHERE "+sqlWhere.join(" AND ");

                const [results1, fields1, error] = await dbCon.query(sql, vals);

                callback(logUID);
            } catch(e) {
                console.error(e);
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
                useNewUrlParser: true, useUnifiedTopology: true
             });
            await client.connect();
            const db = client.db(dbConfig.dbname);

            printObj(`Connected to MongoDB - ${logID}/${dbConfig.dbname}`, "yellow");
            
            callback(db);
            break;
        case "mysql":
            const dbType = dbConfig.type;
            delete dbConfig.type;
            
            const clientMysql = await mysql.createPool(dbConfig);
            printObj(`Connected to MYSQL - ${logID}/${dbConfig.database}`, "yellow");
            
            dbConfig.type = dbType;

            callback(clientMysql);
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
        case "mysql":
            dbCon.disconnect();
            break;
    }
}

function updateLogPacket(logData, logConfig) {
    logData.timestamp = moment().format("Y-M-D HH:mm:ss");

    if(!logConfig.defaultData) logConfig.defaultData = {};

    logData = _.extend({}, logConfig.defaultData, logData);

    return logData;
}

async function generateMySQLLogTable(logDbTable, dbCon) {
    const create_sql = `CREATE TABLE ${logDbTable} (
          log_uid varchar(150) NOT NULL,
          log_key varchar(150) NOT NULL DEFAULT '',
          log_level varchar(150) NOT NULL DEFAULT '',
          trace_id varchar(15) NOT NULL DEFAULT '-',
          json_data text,
          xtras_1 text,
          xtras_2 text,
          xtras_3 text,
          timestamp timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
          created_by varchar(30) DEFAULT '',
          created_on timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
          edited_on timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
          UNIQUE KEY log_uid (log_uid),
          KEY log_key (log_key),
          KEY trace_id (trace_id),
          KEY json_data (json_data(1000)),
          KEY xtras_1 (xtras_1(1000)),
          KEY xtras_2 (xtras_2(1000)),
          KEY xtras_3 (xtras_3(1000))
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3;`;
    await dbCon.query(create_sql);
}
