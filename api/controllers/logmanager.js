//Logs Manager - manage all the connected logs and matches to appropriate log db

const LOGS = {};

module.exports = {
    initialize: function() {
        printObj(`LogManager Initalized with ${Object.keys(CONFIG.logkeys).length} Connectors`, "sky");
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
                "dbcon": true,
            };
        } else {
            LOGS[logID].socks.push(sockID);
        }
        callback(logObject);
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

    disconnect: function(logID) {
        
    },

    logData: function(logID, logKey, logLevel, logData, callback) {
        if(LOGS[logID]==null || !LOGS[logID].dbcon) {
            callback(false, "LogID initiation error (1)");
            return;
        }
        if(LOGS[logID].data.validate) {
            let vStatus = validateRule(logData, LOGS[logID].data.validate);

            if (!vStatus.status) {
                callback(false, "Input Validation Failed", vStatus.errors);
                return;
            }
        }


        console.log("XXX", LOGS[logID], logData);
        callback({"status": "success", "logid": 0});
    }
}