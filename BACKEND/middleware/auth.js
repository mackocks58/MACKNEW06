const jwt = require("jsonwebtoken");
const express = require("express");

const SECRET = process.env.JWT_SECRET || "MY_SECRET_KEY";

function authMiddleware(req, res, next) {
    const authHeader = req.headers.authorization;

    if(!authHeader) {
        return res.status(401).json({message:"No token provided"});
    }
    
    const token = authHeader.split(" ")[1];

    try {
        const decoded = jwt.verify(token, SECRET);
        req.user = decoded;
        next();
    }
    catch(error) {
        res.status(401).json({message:"Session Expired. Please login to continue", status:"401"});
    }
}

module.exports = authMiddleware;