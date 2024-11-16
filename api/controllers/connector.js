//MicroService based connector common between all SmartinfoLogiks Products

const { WebSocketServer } = require('ws')
const sockserver = new WebSocketServer({ port: CONFIG.log_port });

const SOCKET_REPO = {

};

module.exports = {
    initialize: function() {
      sockserver.on('connection', (ws, req, client) => {
        var sockID = generateID();

        if(req.headers.authorization==null) {
          ws.send(JSON.stringify({"status": "unauthorized", "msg": "Authorization Missing"}));
          ws.terminate();
          return;
        }
        
        const logID = (req.url && req.url.length>2)?req.url.substring(1):"default";
        //const authKey = req.headers['auth-key'];
        const authKey = req.headers.authorization.split(" ")[1];
        
        console.log('New client connected!', sockID);

        LOGMANAGER.validateConnection(logID, authKey, getClientIP(req, ws), sockID, function(logObject, errorMessage) {
          if(!logObject) {
            ws.send(JSON.stringify({"status": "unauthorized", "msg": errorMessage}));
            ws.terminate();
            return;
          }
          SOCKET_REPO[sockID] = logObject;

          //let interval = setInterval(function(){ws.ping()}, 50e3)
          ws.send(JSON.stringify({"status": "success", "sockid": sockID}));
          
          ws.on('close', () => {
            LOGMANAGER.disconnect(logID, sockID);
            console.log('Client has disconnected!', sockID);
          })
          ws.onerror = function () {
            console.log('websocket error', sockID);
          }

          ws.on('message', data => {
            // console.log(`Round-trip time: ${Date.now() - data} ms`);
            // sockserver.clients.forEach(client => {
            //   console.log(`distributing message: ${data}`)
            //   client.send(`${data}`)
            // })
            //`${data}`
            try {
              data = JSON.parse(data.toString());

              switch(data.cmd) {
                case "stats":
                  sendMessage(ws, {"status": "success", "data": {
                    "server": {
                      "clients": Object.keys(SOCKET_REPO).length
                    },
                    "connector": LOGMANAGER.stats(logID)
                  }});
                  break;
                case "log":
                  if(data.data==null) {
                    sendMessage(ws, {"status": "error", "logKey": logKey, "msg": "LogData Missing"});
                    return;
                  }
    
                  var logKey = data.logkey?data.logkey:"general";
                  var logLevel = data.loglevel?data.loglevel:"info";
                  var logData = data.data;
    
                  LOGMANAGER.logData(logID, logKey, logLevel, logData, function(logID, errorMessage1) {
                    if(logID)
                      sendMessage(ws, {"status": "success", "logKey": logKey,"logid": logID});
                    else
                      sendMessage(ws, {"status": "error", "logKey": logKey, "msg": errorMessage1});
                  });
                  break;
                default:
                  sendMessage(ws, {"status": "error", "msg": "Command Not Supported"});
              }
            } catch(e) {
              console.log("Parsing Error", e);
              sendMessage(ws, {"status": "error", "logKey": logKey, "msg": "Error parsing Message"});
            }
          })
        });
    })

    printObj(`Connector Started @ `+moment().format()+` and can be accessed on ws://${CONFIG.host}:${CONFIG.log_port}/`, "sky");
  }
}

function sendMessage(ws, msgObj) {
  if(typeof msgObj == "object")
    ws.send(JSON.stringify(msgObj));
  else if(Array.isArray(msgObj))
    ws.send(JSON.stringify(msgObj));
  else
    ws.send(msgObj);
}