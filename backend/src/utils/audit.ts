import { AuditEvent } from "../models/AuditEvent";
import type { Request, Response } from "express";
export async function audit(req:Request,res:Response,action:string,entityType:string,entityId="",details:Record<string,unknown>={}){
 const actor=res.locals.adminUser;
 await AuditEvent.create({actorId:actor?._id||null,actorEmail:actor?.email||"system",action,entityType,entityId,details,ip:req.ip||""});
}
