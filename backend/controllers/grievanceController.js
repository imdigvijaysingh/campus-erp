const crypto = require('crypto');
const Grievance = require('../models/Grievance');
const Setting = require('../models/Setting');
const Institution = require('../models/Institution');
const User = require('../models/User');
const Role = require('../models/Role');
const logAuditEvent = require('../utils/auditLogger');

// Helper to resolve the configured grievance notification email
const resolveNotificationEmail = async () => {
  try {
    const setting = await Setting.findOne().select('grievanceNotificationEmail');
    if (setting?.grievanceNotificationEmail && setting.grievanceNotificationEmail.trim()) {
      return setting.grievanceNotificationEmail.trim();
    }
    const superAdminRole = await Role.findOne({ name: 'SuperAdmin' });
    if (superAdminRole) {
      const superAdmin = await User.findOne({ role: superAdminRole._id }).select('email');
      if (superAdmin?.email) {
        return superAdmin.email;
      }
    }
  } catch (_) {
    // Fallback below
  }
  return 'admin@Shyvora.in';
};

// @desc    Submit a new grievance / safety incident (Public or Admin)
// @route   POST /api/v1/grievances
// @access  Public
exports.createGrievance = async (req, res) => {
  try {
    const {
      category,
      role,
      isAnonymous,
      complainantName,
      email,
      phone,
      incidentDate,
      location,
      description
    } = req.body;

    if (!description || !description.trim()) {
      return res.status(400).json({ success: false, message: 'Details of incident / grievance are required.' });
    }

    const referenceToken = 'SHY-WF-' + crypto.randomBytes(3).toString('hex').toUpperCase();

    const grievance = await Grievance.create({
      referenceToken,
      category: category || 'ANTI_RAGGING',
      role: role || 'Student',
      isAnonymous: Boolean(isAnonymous),
      complainantName: isAnonymous ? 'Anonymous (Identity Protected)' : (complainantName || 'Not Provided'),
      email: isAnonymous ? '' : (email || ''),
      phone: isAnonymous ? '' : (phone || ''),
      incidentDate: incidentDate || '',
      location: location || '',
      description: description.trim()
    });

    // Look up configured notification email (or fallback to SuperAdmin email)
    const superAdminEmail = await resolveNotificationEmail();

    logAuditEvent(req, {
      action: 'CREATE',
      resource: 'Grievance',
      resourceId: grievance._id,
      details: `Safety grievance ${referenceToken} registered (${grievance.category})`,
      riskLevel: 'HIGH'
    }).catch(() => {});

    res.status(201).json({
      success: true,
      data: grievance,
      notifyEmail: superAdminEmail
    });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

// @desc    Get all grievances for Admin Safety Center
// @route   GET /api/v1/grievances
// @access  Private (SuperAdmin, Admin, Staff)
exports.getGrievances = async (req, res) => {
  try {
    const grievances = await Grievance.find({}).sort({ createdAt: -1 });
    res.status(200).json({ success: true, data: grievances });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Update grievance status or remarks
// @route   PUT /api/v1/grievances/:id
// @access  Private (SuperAdmin, Admin, Staff)
exports.updateGrievance = async (req, res) => {
  try {
    const { status, adminRemarks, assignedTo } = req.body;
    const grievance = await Grievance.findByIdAndUpdate(
      req.params.id,
      {
        ...(status && { status }),
        ...(adminRemarks !== undefined && { adminRemarks }),
        ...(assignedTo && { assignedTo })
      },
      { new: true, runValidators: true }
    );

    if (!grievance) {
      return res.status(404).json({ success: false, message: 'Grievance not found' });
    }

    res.status(200).json({ success: true, data: grievance });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

// @desc    Get configured grievance notification email
// @route   GET /api/v1/grievances/notification-email
// @access  Private (SuperAdmin, Admin)
exports.getNotificationEmail = async (req, res) => {
  try {
    const email = await resolveNotificationEmail();
    res.status(200).json({ success: true, email });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Update grievance notification email
// @route   PUT /api/v1/grievances/notification-email
// @access  Private (SuperAdmin, Admin)
exports.updateNotificationEmail = async (req, res) => {
  try {
    const { email } = req.body;
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return res.status(400).json({ success: false, message: 'Please provide a valid email address.' });
    }

    const cleanEmail = email.trim();
    let setting = await Setting.findOne();
    if (setting) {
      setting.grievanceNotificationEmail = cleanEmail;
      await setting.save();
    } else {
      const inst = await Institution.findOne().select('_id');
      if (inst) {
        await Setting.create({ institutionId: inst._id, grievanceNotificationEmail: cleanEmail });
      }
    }

    logAuditEvent(req, {
      action: 'UPDATE',
      resource: 'Setting',
      details: `Grievance notification email updated to ${cleanEmail}`,
      riskLevel: 'MEDIUM'
    }).catch(() => {});

    res.status(200).json({ success: true, email: cleanEmail, message: 'Notification email updated successfully.' });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};
