const mongoose = require('mongoose');

const schema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  messageId: { type: mongoose.Schema.Types.ObjectId, ref: 'AdminMessage', required: true }
});

schema.index({ userId: 1, messageId: 1 }, { unique: true });

module.exports = mongoose.model('AdminMessageRead', schema);
