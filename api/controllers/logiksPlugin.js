//Socket Client for outward Connector as per LogiksPlugin Guidelines

const { WebSocketServer } = require('ws')

module.exports = {

    initialize: function() {

        


        printObj(`Socket Client/LogiksPlugins Started @ `+moment().format(), "sky");
    }
}