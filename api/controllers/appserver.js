//App Server for default system

const express = require('express');

module.exports = {
    initialize: function() {
        app.use(express.json());

        app.get('/', (req, res, next) => {
            res.send('Welcome to LogServer');
            return next();
          });
        
        
        app.listen(_CONFIG.PORT, () => {
            console.log("\n\x1b[34m%s\x1b[0m",`LogServer Started @ `+moment().format()+` and can be accessed on http://localhost:${process.env.HOOK_PORT}/`);
        
            console.log("\n\x1b[34m%s\x1b[0m","LogServer Initialization Completed @ "+moment().format());
          })

        printObj("AppServer Initiated", "sky");
    }
}