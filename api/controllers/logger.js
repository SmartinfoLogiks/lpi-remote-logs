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

module.exports = {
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
                _LOGGER.trace(logObj);
            break;
            case "debug":
                _LOGGER.debug(logObj);
            break;
            case "info":
                _LOGGER.info(logObj);
            break;
            case "warn":
                _LOGGER.warn(logObj);
            break;
            case "error":
                _LOGGER.error(logObj);
            break;
            case "fatal":
                _LOGGER.fatal(logObj);
            break;
            default:
                return false;
        }

        return true;
    },

    getLogger: function() {
        return _LOGGER;
    }
};