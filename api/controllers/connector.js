//MicroService based connector common between all SmartinfoLogiks Products

const { WebSocketServer } = require('ws')
const sockserver = new WebSocketServer({ port: CONFIG.log_port });

module.exports = {
    initialize: function() {
      sockserver.on('connection', ws => {
        console.log('New client connected!')
        
        ws.send('connection established')
        
        ws.on('close', () => console.log('Client has disconnected!'))
    
        ws.on('message', data => {
          // sockserver.clients.forEach(client => {
          //   console.log(`distributing message: ${data}`)
          //   client.send(`${data}`)
          // })
          ws.send(`${data}`);
        })
        ws.onerror = function () {
          console.log('websocket error')
        }
    })
    printObj(`Connector Started @ `+moment().format()+` and can be accessed on ws://${CONFIG.host}:${CONFIG.log_port}/`, "sky");
  }
}