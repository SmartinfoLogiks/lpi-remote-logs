//App Server for default system

const express = require('express');
const app = express();

module.exports = {
    initialize: function() {
        app.use(express.json());

        app.get('/', (req, res, next) => {
            res.send('Welcome to LogServer');
            return next();
          });
        
        
        app.listen(CONFIG.port, () => {
            printObj(`API Started @ `+moment().format()+` and can be accessed on http://${CONFIG.host}:${CONFIG.port}/`, 'sky');
          })
    }
}