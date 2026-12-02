import type {Request,Response,NextFunction} from "express";
import {AdminUser} from "../models/AdminUser";
export async function requireAdmin(req:Request,res:Response,next:NextFunction){
 try{
  if(!req.session.adminUserId)return res.status(401).json({error:"Authentication required"});
  const user=await AdminUser.findOne({_id:req.session.adminUserId,isActive:true}).select("_id email role mfaEnabled");
  if(!user){req.session.destroy(()=>undefined);return res.status(401).json({error:"Session is no longer valid"});}
  res.locals.adminUser=user;next();
 }catch{return res.status(500).json({error:"Unable to verify session"});}
}
