//Socket Client for outward Connector as per LogiksPlugin Guidelines

const WebSocket = require('ws');
var pluginSocketServer = false;

var PLUGIN_SERVERS = {};

// Configuration for reconnection attempts
let retryCount = 0;   // Current retry attempt
const maxRetries = CONFIG.plugin_server.maxRetries; // Maximum number of retry attempts
const baseRetryDelay = CONFIG.plugin_server.baseRetryDelay; // Base delay in milliseconds (1 second)
const useExponentialBackoff = CONFIG.plugin_server.useExponentialBackoff; // Exponential backoff

module.exports = {

    initialize: function() {
        connectWebSocket();

        printObj(`Socket Client/LogiksPlugins Started @ `+moment().format(), "sky");
    },

    recieveRAWMessage: function(data, ws, callback) {
      if(data.status) {
        recieveStatusMessage(data);
      } else {
          recieveMessage(data.cmd, data.data, function(response, errorMessage1) {
            if(response)
              sendMessage(ws, {"status": "success", "msg": response});
            else
              sendMessage(ws, {"status": "error", "msg": errorMessage1});
          });
      }
    },

    recieveMessage: function(cmdKey, logData, callback) {
      recieveMessage(cmdKey, logData, callback)
    }
}

function recieveMessage(cmdKey, logData, callback, ws) {
  // console.log("XXXXX", cmdKey, logData);
  switch(cmdKey) {
    case "stats":
      sendMessage(ws, {"status": "success", "data": LOGMANAGER.stats(logID)});
      break;
    case "log":
      if(logData==null) {
        sendMessage(ws, {"status": "error", "logKey": logKey, "msg": "LogData Missing"});
        return;
      }
      
      var logKey = logData.logkey?logData.logkey:"general";
      var logLevel = logData.loglevel?logData.loglevel:"info";
      var logID = logData.logid?logData.logid:"default";

      LOGMANAGER.loadConnection(logID, "0.0.0.0", function() {
        LOGMANAGER.logData(logID, logKey, logLevel, logData, function(logID, errorMessage1) {
            callback(logID, errorMessage1);
          });
      });
      break;
    case "update":
      if(logData==null) {
        sendMessage(ws, {"status": "error", "logKey": logKey, "msg": "LogData Missing"});
        return;
      }

      var logID = logData.logid?logData.logid:"default";
      var logKey = logData.logkey?logData.logkey:"general";
      var loguid = logData.loguid;

      LOGMANAGER.loadConnection(logID, "0.0.0.0", function() {
        LOGMANAGER.updateLog(logID, logKey, loguid, logData, function(logUpdateID, errorMessage1) {
            callback(logUpdateID, errorMessage1);
          });
      });
      break;
    default:
      sendMessage(ws, {"status": "error", "msg": "Command Not Supported"});
  }
}

function recieveStatusMessage(data) {
  console.log("This is a response message", data);
  switch(data.status) {
    case "error":
        break;
    case "success":
        break;
    case "okay":
        break;
    default:
        break;
  }
}

function sendMessage(ws, msgObj) {
    if(ws == null) return;

    var isBinary = false;
    if(typeof msgObj == "object")
      ws.send(JSON.stringify(msgObj), { binary: isBinary });
    else if(Array.isArray(msgObj))
      ws.send(JSON.stringify(msgObj), { binary: isBinary });
    else
      ws.send(msgObj, { binary: isBinary });
}

function retryConnection() {
    retryCount++;
    if(useExponentialBackoff) {
      const retryDelay = baseRetryDelay * Math.pow(2, retryCount - 1); // Exponential backoff
      console.log(`Retrying connection in ${retryDelay / 1000} seconds...`);
    
      setTimeout(() => {
        connectWebSocket();
      }, retryDelay);
    } else {
      const retryDelay = baseRetryDelay * retryCount; // Sequential backoff
      console.log(`Retrying connection in ${retryDelay / 1000} seconds...`);
    
      setTimeout(() => {
        connectWebSocket();
      }, retryDelay);
    }
}

function connectWebSocket() {
    pluginSocketServer = new WebSocket(CONFIG.plugin_server.url, {
        headers: {
            Authorization: `Bearer ${CONFIG.plugin_server.auth_key}`,
        }
    });

    const pingInterval = setInterval(() => {
        if (pluginSocketServer.readyState === WebSocket.OPEN) {
            pluginSocketServer.ping();
            console.log('Ping sent');
        }
      }, 30000);

    // Event: Connection opened
    pluginSocketServer.on('open', () => {
        retryCount = 0;
        console.log('Connected to WebSocket server');
    
        // Example: Sending a message to the server
        // const message = { type: 'greeting', content: 'Hello, Server!' };
        // pluginSocketServer.send(JSON.stringify(message));
    });
    
    // Event: Receiving a message from the server
    pluginSocketServer.on('message', (data) => {
        const ws = pluginSocketServer;
        console.log("MESSAGE_RECIEVED", data.toString());

        try {
            data = JSON.parse(data.toString());

            if(data.status) {
              recieveStatusMessage(data);
            } else {
                recieveMessage(data.cmd, data, function(logID, errorMessage1) {
                  if(logID)
                    sendMessage(ws, {"status": "success", "logid": logID});
                  else
                    sendMessage(ws, {"status": "error", "msg": errorMessage1});
                });
            }
          } catch(e) {
            console.log("Parsing Error", e);
            sendMessage(ws, {"status": "error", "logKey": logKey, "msg": "Error parsing Message"});
          }
    });
    
    // Event: Connection closed
    pluginSocketServer.on('close', (code, reason) => {
        clearInterval(pingInterval);
        console.log(`Connection closed. Code: ${code}, Reason: ${reason}`);

        if (retryCount < maxRetries) {
            retryConnection();
        } else {
            console.log('Max retries reached. Restarting Service.');
            process.exit(0);
        }
    });
    
    // Event: Error handling
    pluginSocketServer.on('error', (error) => {
        console.error('WebSocket error:', error.message);
        pluginSocketServer.close(); // Close connection on error to trigger retry
    });
}