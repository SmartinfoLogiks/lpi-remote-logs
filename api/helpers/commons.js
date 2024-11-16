/*
 * General Common Functions
 * 
 * */

const Validator = require('validatorjs');
const { customAlphabet } = require("nanoid");

global.generateID = function(length) {
    if(length==null) length = 12;
    //return nanoid.nanoid(length);
    return customAlphabet("0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ", 12)();
}

global.getClientIP = function(req) {
  if(req.headers['x-forwarded-for']) return req.headers['x-forwarded-for'];
  else if(req.socket.remoteAddress!=null) return req.socket.remoteAddress;
  else return "0.0.0.0";
}

global.validateRule = function(formData, ruleObj) {
  let validation = new Validator(formData, ruleObj);

  return {
    "status": validation.passes(),
    "errors": validation.errors.all()
  };
}