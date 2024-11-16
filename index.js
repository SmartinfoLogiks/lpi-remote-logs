//Main file for starting and running this server

require('dotenv').config();

global.moment = require('moment');
global._ = require('lodash');
global.axios = require('axios');//.default;
global.glob = require('glob');
global.fs = require('fs');
global.path = require('path');
global.md5 = require('md5');

const express = require('express');
global.app = express();
const cron = require('node-cron');

console.log("\x1b[34m%s\x1b[0m","\nLogiksLog Server Initialization Started @ "+moment().format(),"\n");

process.env.START_TIME = moment().format();
process.env.ROOT_PATH  = __dirname;

const CONFIG = require('./api/config');
if(CONFIG==null) {
	console.log("\x1b[31m%s\x1b[0m","\nLogiksLog Server Configuration Not Found");
	process.exit(0);
}
global.LOGGER = CONFIG.LOGGER;
global.CONFIG = CONFIG;

require('./api/core');

//Initialize Helpers
fs.readdirSync('./api/helpers/').forEach(function(file) {
    if ((file.indexOf(".js") > 0 && (file.indexOf(".js") + 3 == file.length))) {
        var clsName = file.replace('.js','').toUpperCase();
        var filePath = path.resolve('./api/helpers/' + file);

        console.log("> Loading Helper", clsName);

        global[clsName] = require(filePath);

        if(global[clsName].initialize!=null) {
            global[clsName].initialize();
        }
    }
});

//Initialize Controllers
fs.readdirSync('./api/controllers/').forEach(function(file) {
    if ((file.indexOf(".js") > 0 && (file.indexOf(".js") + 3 == file.length))) {
        var clsName = file.replace('.js','').toUpperCase();
        var filePath = path.resolve('./api/controllers/' + file);

        console.log("> Loading Controller", clsName);

        global[clsName] = require(filePath);
        //APPINDEX.CONTROLLERS[clsName] = global[clsName];
        
        if(global[clsName].initialize!=null) {
            global[clsName].initialize();
        }
    }
});

//Process Cleanup
function exitHandler(options, exitCode) {
    if(options=="exit") return;
    console.log("\n\x1b[31m%s\x1b[0m","LogiksLog Server Shutting Down @ "+moment().format());
	process.exit(0);
}

[`exit`, `SIGINT`, `SIGUSR1`, `SIGUSR2`, `uncaughtException`, `SIGTERM`].forEach((eventType) => {
    process.on(eventType, exitHandler.bind(null, eventType));
})

process.on('uncaughtException', function(err) {
    console.error(err.name,err.message,err.stack);
});

setTimeout(function() {
    console.log("\n\x1b[31m%s\x1b[0m","LogServer Initialization Completed @ "+moment().format());
}, 1000);
