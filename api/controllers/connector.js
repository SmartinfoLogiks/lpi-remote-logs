//MicroService based connector common between all SmartinfoLogiks Products

const { WebSocketServer } = require('ws')
const sockserver = new WebSocketServer({ port: _CONFIG.LOG_PORT });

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

module.exports = {
    initialize: function() {
        printObj("Connector Initiated", "sky");
    }
}