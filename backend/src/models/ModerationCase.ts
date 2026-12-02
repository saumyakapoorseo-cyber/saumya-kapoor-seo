import { Schema, model, models } from "mongoose";
const ModerationCaseSchema=new Schema({listingId:{type:Schema.Types.ObjectId,ref:"ProfessionalListing",required:true,index:true},kind:{type:String,enum:["report","appeal","takedown"],required:true},reason:{type:String,required:true,maxlength:2000},contactEmail:{type:String,default:"",maxlength:254},status:{type:String,enum:["open","in_review","resolved","dismissed"],default:"open",index:true},resolution:{type:String,default:"",maxlength:2000},createdBy:{type:String,default:"public"},resolvedBy:{type:Schema.Types.ObjectId,ref:"AdminUser",default:null}},{timestamps:true});
ModerationCaseSchema.index({status:1,createdAt:-1});
export const ModerationCase=models.ModerationCase||model("ModerationCase",ModerationCaseSchema);
