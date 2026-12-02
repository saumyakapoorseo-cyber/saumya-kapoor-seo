import { Schema, model, models } from "mongoose";
const AuditEventSchema = new Schema({ actorId:{type:Schema.Types.ObjectId,ref:"AdminUser",default:null}, actorEmail:{type:String,default:"system"}, action:{type:String,required:true,index:true}, entityType:{type:String,required:true,index:true}, entityId:{type:String,default:""}, details:{type:Schema.Types.Mixed,default:{}}, ip:{type:String,default:""} },{timestamps:true});
AuditEventSchema.index({createdAt:-1});
export const AuditEvent=models.AuditEvent||model("AuditEvent",AuditEventSchema);
