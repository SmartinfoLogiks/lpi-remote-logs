//App Server for default system

const express = require('express');
const app = express();

module.exports = {
    initialize: function() {
      app.use(express.json());

      app.get('/', (req, res, next) => {
          res.send(CONFIG.welcome);
          return next();
        });
      
      app.post('/:logid?', (req, res, next) => {
          var sockID = generateID();

          if(req.headers.authorization==null) {
            res.send({"status": "error", "msg":"Authorization Missing"});
            return next();
          }

          const logID = (req.params.logid && req.params.logid.length>2)?req.url.substring(1):"default";
          //const authKey = req.headers['auth-key'];
          const authKey = req.headers.authorization.split(" ")[1];

          LOGMANAGER.validateConnection(logID, authKey, getClientIP(req), sockID, function(logObject, errorMessage) {
            if(!logObject) {
              res.send({"status": "error", "msg": errorMessage});
              return next();
            }
            var data = req.body;

            switch(data.cmd) {
              case "stats":
                sendMessage(res, {"status": "success", "data": LOGMANAGER.stats(logID)});
                break;
              case "log":
                if(data.data==null) {
                  sendMessage(res, {"status": "error", "logKey": logKey, "msg": "LogData Missing"});
                  return;
                }
  
                var logData = data.data;
                var logKey = logData.logkey?logData.logkey:"general";
                var logLevel = logData.loglevel?logData.loglevel:"info";
                
                LOGMANAGER.logData(logID, logKey, logLevel, logData, function(logInsertID, errorMessage1) {
                  if(logInsertID)
                    sendMessage(res, {"status": "success", "logKey": logKey, "_id": logInsertID});
                  else
                    sendMessage(res, {"status": "error", "logKey": logKey, "msg": errorMessage1});
                });
                break;
              case "update":
                if(data.data==null) {
                  sendMessage(res, {"status": "error", "logKey": logKey, "msg": "LogData Missing"});
                  return;
                }

                var logData = data.data;
                var loguid = logData.loguid;
                var logKey = logData.logkey?logData.logkey:"general";

                LOGMANAGER.updateLog(logID, logKey, loguid, logData, function(logInsertID, errorMessage1) {
                  if(logInsertID)
                    sendMessage(res, {"status": "success", "logKey": logKey, "_id": logInsertID});
                  else
                    sendMessage(res, {"status": "error", "logKey": logKey, "msg": errorMessage1});
                });
                break;
              default:
                sendMessage(res, {"status": "error", "msg": "Command Not Supported"});
            }
          });
        });
      
      app.listen(CONFIG.port, () => {
          printObj(`API Started @ `+moment().format()+` and can be accessed on http://${CONFIG.host}:${CONFIG.port}/`, 'sky');
        })
    }
}

function sendMessage(res, mssObj) {
  res.send(mssObj);
}