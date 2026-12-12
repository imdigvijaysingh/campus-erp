const crypto = require('crypto');
const Grievance = require('../models/Grievance');
const User = require('../models/User');
const Role = require('../models/Role');
const logAuditEvent = require('../utils/auditLogger');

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

    // Look up SuperAdmin email(s) so frontend notification can target the owner/super-admin
    let superAdminEmail = 'admin@Shyvora.in';
    try {
      const superAdminRole = await Role.findOne({ name: 'SuperAdmin' });
      if (superAdminRole) {
        const superAdmin = await User.findOne({ role: superAdminRole._id }).select('email');
        if (superAdmin?.email) {
          superAdminEmail = superAdmin.email;
        }
      }
    } catch (_) {
      // Fallback to default owner email
    }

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
