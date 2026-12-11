const mongoose = require('mongoose');

const SOIL_TYPE_ENUM = [
'sandy','clay','loam','silt','black','red','volcanic','laterite','unknown'
];

const soilReportSchema = new mongoose.Schema({

userId:{
type:mongoose.Schema.Types.ObjectId,
ref:'User',
required:true
},

soilType:{
type:String,
enum:SOIL_TYPE_ENUM,
default:'unknown'
},

soilColor:String,

previousCrop:String,

fieldObservations:String,

photoReportId:{type:mongoose.Schema.Types.ObjectId,ref:'SoilReport'},

waterSupply:String,

measuredPh:{type:Number,min:0,max:14},

analysis:{
fertility:String,
organicMatter:String,
nutrientDeficiency:String,
phLevel:String,
summary:String,
photoObservations:[String],
findings:[{_id:false,issue:String,evidence:String,recommendation:String,verification:String}]
},

suggestions:{
fertilizers:[String],
compostMethods:[String],
cropRotation:[String],
cropMatches:[{_id:false,crop:String,reason:String}],
waterRetention:[String],
improvementSteps:[String]
},

imageUrl:String,
source:{type:String,enum:['import'],immutable:true}

},{
timestamps:true
});

soilReportSchema.index({ userId: 1, createdAt: -1, _id: -1 });

soilReportSchema.statics.farmerHistoryFilter = function (userId, now = new Date()) {
  return {
    userId,
    createdAt: { $type: 'date', $lte: now },
    $expr: {
      $gt: [
        { $dateAdd: { startDate: '$createdAt', unit: 'month', amount: 3, timezone: 'Africa/Nairobi' } },
        now,
      ],
    },
  };
};

module.exports = mongoose.model('SoilReport',soilReportSchema);
module.exports.SOIL_TYPE_ENUM = SOIL_TYPE_ENUM;
