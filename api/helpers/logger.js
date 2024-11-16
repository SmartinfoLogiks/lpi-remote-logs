/*
 * Logging functions
 * Create A Logger, may be we will remove this in future
 * LEVELS : trace,debug,info,warn,error,fatal
 * 
 * // console.error("ERROR CONSOLE 1");
 * // logger.debug("DEBUG CONSOLE 3");
 * // logger.info("INFO CONSOLE 3");
 * // logger.warn("WARN CONSOLE 3");
 * // logger.error("ERROR CONSOLE 30");
 * 
 * 
 * */

const bunyan = require('bunyan');
// const RotatingFileStream = require('bunyan-rotating-file-stream');

var LOGGEROBJ = null;

module.exports = {

    initialize: function() {
		LOGGEROBJ = bunyan.createLogger({
            name: "LOGIKS_LOGS",
            streams: CONFIG.LOGGER.default
        });

		printObj("LOGGERS Initialized", "sky");
    },

    /**
     * Logs a message with the given logLevel
     * @param {String} logObj - The message to log
     * @param {String} [logLevel="info"] - The log level to use for the message
     * @return {Boolean} true if logged, false otherwise
     */
    log: function(logObj, logLevel) {
        if(logLevel==null) logLevel = "info";

		switch(logLevel) {
            case "trace":
                LOGGEROBJ.trace(logObj);
            break;
            case "debug":
                LOGGEROBJ.debug(logObj);
            break;
            case "info":
                LOGGEROBJ.info(logObj);
            break;
            case "warn":
                LOGGEROBJ.warn(logObj);
            break;
            case "error":
                LOGGEROBJ.error(logObj);
            break;
            case "fatal":
                LOGGEROBJ.fatal(logObj);
            break;
            default:
                return false;
        }

        return true;
    },

    getLogger: function() {
        return LOGGER;
    }
};