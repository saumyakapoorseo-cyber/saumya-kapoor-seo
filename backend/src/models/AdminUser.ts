import { Schema, model, models } from "mongoose";
const AdminUserSchema = new Schema({
 email:{type:String,required:true,unique:true,lowercase:true,trim:true},
 passwordHash:{type:String,required:true,select:false},
 role:{type:String,enum:["owner","admin","editor"],default:"admin"},
 isActive:{type:Boolean,default:true},lastLoginAt:{type:Date,default:null},
 mfaEnabled:{type:Boolean,default:false},mfaSecret:{type:String,select:false},pendingMfaSecret:{type:String,select:false},recoveryCodeHashes:{type:[String],select:false,default:[]}
},{timestamps:true});
export const AdminUser=models.AdminUser||model("AdminUser",AdminUserSchema);
