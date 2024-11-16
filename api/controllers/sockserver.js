//Socket Server for Inward Connector as per LogiksPlugin Guidelines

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

              LOGIKSPLUGIN.recieveRAWMessage(data, ws, function(response, errorMessage1) {
                console.log("SOCKSSERVER_RECIEVE_MESSAGE", response, errorMessage1);
              });
            } catch(e) {
              console.log("Parsing Error", e);
              sendMessage(ws, {"status": "error", "logKey": logKey, "msg": "Error parsing Message"});
            }
          })
        });
    })

    printObj(`Socket Server Started @ `+moment().format()+` and can be accessed on ws://${CONFIG.host}:${CONFIG.log_port}/`, "sky");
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