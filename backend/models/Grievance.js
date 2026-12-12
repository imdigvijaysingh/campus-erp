const mongoose = require('mongoose');

const grievanceSchema = new mongoose.Schema({
  referenceToken: {
    type: String,
    required: true,
    unique: true
  },
  category: {
    type: String,
    enum: ['ANTI_RAGGING', 'UGC_EQUITY', 'ICC_POSH', 'ACCESSIBILITY', 'OTHER'],
    default: 'ANTI_RAGGING'
  },
  role: {
    type: String,
    default: 'Student'
  },
  isAnonymous: {
    type: Boolean,
    default: true
  },
  complainantName: {
    type: String,
    default: 'Anonymous'
  },
  email: {
    type: String,
    default: ''
  },
  phone: {
    type: String,
    default: ''
  },
  incidentDate: {
    type: String,
    default: ''
  },
  location: {
    type: String,
    default: ''
  },
  description: {
    type: String,
    required: [true, 'Grievance description is required']
  },
  status: {
    type: String,
    enum: ['OPEN', 'IN_REVIEW', 'RESOLVED', 'CLOSED'],
    default: 'OPEN'
  },
  assignedTo: {
    type: String,
    default: 'Safety Officer / Statutory Committee'
  },
  adminRemarks: {
    type: String,
    default: ''
  }
}, { timestamps: true });

module.exports = mongoose.model('Grievance', grievanceSchema);
