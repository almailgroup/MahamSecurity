import authValidator from "./user/authValidator";
import guardTypeValidator from "./guard/guardTypeValidator";
import guardLeavePolicyValidator from "./guard/guardLeavePolicyValidator";
import companyValidator from "./company/companyValidator";
import emailSmtpValidator from "./company/emailSmtpValidator";
import userValidator from "./user/userValidator";
import siteValidator from "./site/siteValidator";
import siteSupervisorValidator from "./siteSupervisor/siteSupervisorValidator";
import instructionValidator from "./instruction/instructionValidator";
import visitorValidator from "./visitor/visitorValidator";
import packageValidator from "./package/packageValidator";
import shiftingValidator from "./shifting/shiftingValidator";
import schedulingValidator from "./scheduling/schedulingValidator";
import leavePolicyValidator from "./leavePolicy/leavePolicyValidator";
import leaveSettingValidator from "./leaveSetting/leaveSettingValidator";
import leaveValidator from "./leave/leaveValidator";
import attendanceValidator from "./attendance/attendanceValidator";
import attendanceApprovalValidator from "./attendance/attendanceApprovalValidator";
import manualEntryValidator from "./attendance/manualEntryValidator";
import holidaySettingValidator from "./holiday/holidaySettingValidator";
import availabilitySettingValidator from "./availability/availabilitySettingValidator";
import sosValidator from "./sos/sosValidator";
import payrollSettingValidator from "./payroll/payrollSettingValidator";
import payrollValidator from "./payroll/payrollValidator";
import noteValidator from "./note/noteValidator";
// import taxSettingValidator from "./tax/taxSettingValidator";
import taskValidator from "./task/taskValidator";
import permissionValidator from "./permission/permissionValidator";
import roleValidator from "./role/roleValidator";
import supportTicketValidator from "./supportTicket/supportTicketValidator";
import complainValidator from "./complain/complainValidator";
import cmsValidator from "./cms/cmsValidator";
import settingValidator from "./setting/settingValidator";
import profileUpdateRequestValidator from "./profileUpdateRequest/profileUpdateRequestValidator";
import incidentReportValidator from "./incidentReport/incidentReportValidator";
import companyLeavePolicyValidator from "./companyLeavePolicy/companyLeavePolicyValidator";
import feedbackValidator from "./feedback/feedback.validation";
import newsValidator from "./news/newsValidator";
import announcementValidator from "./announcement/announcementValidator";
import penaltyValidator from "./penalty/penaltyValidator";
import selfieReminderValidator from "./selfieReminder/selfieReminderValidator";
import peerVerificationValidator from "./peerVerification/peerVerificationValidator";
import adminSettingValidator from "./adminSetting/adminSettingValidator";
import selfieReminderSettingValidator from "./setting/selfieReminderSettingValidator";
import sendNotificationValidator from "./sendNotification/sendNotificationValidator";
import sendEmailValidator from "./sendEmail/sendEmailValidator";
import policyTemplateValidator from "./policyTemplate/policyTemplateValidator";
import policyValidator from "./policy/policyValidator";
import assetValidator from "./asset/assetValidator";
import assetCategoryValidator from "./asset/assetCategoryValidator";
import incidentTypeValidator from "./incidentType/incidentTypeValidator";
import penaltyOptionValidator from "./penalty/penaltyOptionValidator";
import graceConfigValidator from "./setting/graceConfigValidator";
import guardGroupValidator from "./guard/guardGroupValidator";
import deliveryValidator from "./delivery/deliveryValidator";
import deliveryTypeValidator from "./delivery/deliveryTypeValidator";

export default {
  // Policy template validator
  policyTemplateValidator: policyTemplateValidator.policyTemplateValidator,
  // Policy validator
  policyValidator: policyValidator.policyValidator,
  // User auth validator
  loginValidator: authValidator.loginValidator,
  google2faCheckValidator: authValidator.google2faCheckValidator,
  google2faVerifyValidator: authValidator.google2faVerifyValidator,
  google2faCheckLoginTimeValidator: authValidator.google2faCheckLoginTimeValidator,
  forgotPasswordValidator: authValidator.forgotPasswordValidator,
  verifyOtpValidator: authValidator.verifyOtpValidator,
  resendOtpValidator: authValidator.resendOtpValidator,
  resetPasswordValidator: authValidator.resetPasswordValidator,
  changePasswordValidator: authValidator.changePasswordValidator,
  pushtokenValidator: authValidator.pushtokenValidator,
  resetUserPasswordValidator: authValidator.resetUserPasswordValidator,

  // user validator
  sendOtpToOldCredentialValidator: userValidator.sendOtpToOldCredentialValidator,
  changeCredentialValidator: userValidator.changeCredentialValidator,
  accountDeleteRequestApprovalRejectValidator: userValidator.accountDeleteRequestApprovalRejectValidator,

  // Guard type validator
  guardTypeValidator: guardTypeValidator.guardTypeValidator,
  updateGuardTypeValidator: guardTypeValidator.updateGuardTypeValidator,
  guardValidator: guardTypeValidator.guardValidator,
  guardupdateValidator: guardTypeValidator.guardupdateValidator,
  guardIdParamValidator: guardLeavePolicyValidator.guardIdParamValidator,
  confirmPolicyChangeValidator: guardLeavePolicyValidator.confirmPolicyChangeValidator,

  //company validator
  companyValidator: companyValidator.companyValidator,
  updatedcompanyValidator: companyValidator.updatedcompanyValidator,
  companySettingsValidator: companyValidator.companySettingsValidator,
  emailSmtpValidator: emailSmtpValidator.emailSmtpValidator,
  generalSettingValidator: companyValidator.generalSettingValidator,

  // Shifting validator
  shiftingValidator: shiftingValidator.shiftingValidator,
  updateShiftingValidator: shiftingValidator.updateShiftingValidator,

  // Site validator
  siteValidator: siteValidator.siteValidator,
  siteUpdateValidator: siteValidator.siteUpdateValidator,
  siteSupervisorValidator: siteSupervisorValidator.siteSupervisorValidator,
  siteSupervisorUpdateValidator: siteSupervisorValidator.siteSupervisorUpdateValidator,

  //instructor validator
  instructionValidator: instructionValidator.instructionValidator,
  updateInstructionValidator: instructionValidator.updateInstructionValidator,

  //visitor validator
  visitorValidator: visitorValidator.visitorValidator,
  visitorUpdateValidator: visitorValidator.visitorUpdateValidator,
  visitorScanValidator: visitorValidator.visitorScanValidator,

  //package validator
  packageValidator: packageValidator.packageValidator,
  packageUpdateValidator: packageValidator.packageUpdateValidator,

  // scheduling validator
  schedulingValidator: schedulingValidator.schedulingValidator,
  updateSchedulingValidator: schedulingValidator.updateSchedulingValidator,
  changePeriodSchedulingValidator: schedulingValidator.changePeriodSchedulingValidator,

  //leave policy validator
  leavePolicyValidator: leavePolicyValidator.leavePolicyValidator,

  //leave setting validator
  leaveSettingValidator: leaveSettingValidator.leaveSettingValidator,

  //note create and update validator
  noteValidator: noteValidator.noteCreteAndUpdateValidator,

  //feedback create and update validator
  feedbackValidator: feedbackValidator.feedbackCreteAndUpdateValidator,

  //leave validator
  leaveValidator: leaveValidator.leaveValidator,
  approveLeaveValidator: leaveValidator.approveLeaveValidator,
  leaveEditValidator: leaveValidator.leaveEditValidator,
  leaveCancelValidator: leaveValidator.leaveCancelValidator,
  bulkApproveLeaveValidator: leaveValidator.bulkApproveLeaveValidator,

  //attendance validator
  checkInValidator: attendanceValidator.checkInValidator,
  checkOutValidator: attendanceValidator.checkOutValidator,
  selfieVerificationValidator: attendanceValidator.selfieVerificationValidator,
  manualAttendanceUpdateValidator: attendanceValidator.manualAttendanceUpdateValidator,
  manualAttendanceCreateValidator: attendanceValidator.manualAttendanceCreateValidator,
  manualAttendanceTimesValidator: attendanceValidator.manualAttendanceTimesValidator,
  approveAttendanceApprovalValidator: attendanceApprovalValidator.approveAttendanceApprovalValidator,
  rejectAttendanceApprovalValidator: attendanceApprovalValidator.rejectAttendanceApprovalValidator,
  revokeAttendanceApprovalPenaltyValidator:
    attendanceApprovalValidator.revokeAttendanceApprovalPenaltyValidator,
  approveManualEntryRequestValidator: manualEntryValidator.approveManualEntryRequestValidator,
  rejectManualEntryRequestValidator: manualEntryValidator.rejectManualEntryRequestValidator,
  cancelManualEntryRequestValidator: manualEntryValidator.cancelManualEntryRequestValidator,
  revokeManualEntryPenaltyValidator: manualEntryValidator.revokeManualEntryPenaltyValidator,
  revokeIncompleteTaskPenaltyValidator: penaltyValidator.revokeIncompleteTaskPenaltyValidator,

  //holiday validator
  holidaySettingValidator: holidaySettingValidator.holidaySettingValidator,

  //availability setting validator
  availabilitySettingValidator: availabilitySettingValidator.availabilitySettingValidator,

  //payroll setting validator
  payrollSettingValidator: payrollSettingValidator.payrollSettingValidator,
  updatePayrollSettingValidator: payrollSettingValidator.updatePayrollSettingValidator,
  updateMultipleBankDetailsValidator: payrollSettingValidator.updateMultipleBankDetailsValidator,

  //payroll validator
  payrollValidator: payrollValidator.payrollValidator,
  ReleaseBulkSalaryValidator: payrollValidator.ReleaseBulkSalaryValidator,
  updateSalaryValidator: payrollValidator.updateSalaryValidator,
  updateOvertimeBonusValidator: payrollValidator.updateOvertimeBonusValidator,
  calculateSalaryValidator: payrollValidator.calculateSalaryValidator,
  IncompleteTaskPenaltyDecisionsValidator: payrollValidator.IncompleteTaskPenaltyDecisionsValidator,

  //sos validator
  sosAlertValidator: sosValidator.sosAlertValidator,
  sosResponseValidator: sosValidator.sosResponseValidator,

  //tax validator
  // taxSettingValidator: taxSettingValidator.taxSettingValidator,

  //task validator
  taskCreteAndUpdateValidator: taskValidator.taskCreteAndUpdateValidator,
  updateTaskStatusValidator: taskValidator.updateTaskStatusValidator,
  approveScheduledTaskValidator: taskValidator.approveScheduledTaskValidator,
  updateTaskActiveStatusValidator: taskValidator.updateTaskActiveStatusValidator,

  //permission validator
  addPermissionValidator: permissionValidator.addPermissionValidator,
  updatePermissionValidator: permissionValidator.updatePermissionValidator,

  // role validator
  createRoleValidator: roleValidator.createRoleValidator,
  updateRoleValidator: roleValidator.updateRoleValidator,
  createRoleTemplateValidator: roleValidator.createRoleTemplateValidator,
  updateRoleTemplateValidator: roleValidator.updateRoleTemplateValidator,
  subAdminRoleValidator: roleValidator.subAdminRoleValidator,
  updatedsubAdminRoleValidator: roleValidator.updatedsubAdminRoleValidator,

  //support ticket validator
  createTicketValidator: supportTicketValidator.createTicketValidator,
  sendMessageValidator: supportTicketValidator.sendMessageValidator,
  approveTicketValidator: supportTicketValidator.approveTicketValidator,
  assignTicketValidator: supportTicketValidator.assignTicketValidator,

  //complain validator
  complainValidator: complainValidator.complainValidator,
  updateComplainValidator: complainValidator.updateComplainValidator,
  statusUpdateComplainValidator: complainValidator.statusUpdateComplainValidator,
  approveComplainValidator: complainValidator.approveComplainValidator,
  reassignComplainValidator: complainValidator.reassignComplainValidator,

  //term and condition validator
  cmsValidator: cmsValidator.cmsValidator,

  // setting validator
  settingValidator: settingValidator.settingValidator,
  adminSettingValidator: adminSettingValidator.adminSettingValidator,

  // profile update request validator
  createProfileUpdateRequestValidator: profileUpdateRequestValidator.createProfileUpdateRequestValidator,
  actionProfileUpdateRequestValidator: profileUpdateRequestValidator.actionProfileUpdateRequestValidator,
  
  // Incident Report validator
  addIncidentReportValidator: incidentReportValidator.addIncidentReportValidator,
  updateIncidentReportValidator: incidentReportValidator.updateIncidentReportValidator,
  addCompanyIncidentResponseValidator: incidentReportValidator.addCompanyIncidentResponseValidator,
  updateCompanyIncidentResponseValidator: incidentReportValidator.updateCompanyIncidentResponseValidator,
  addSiteIncidentResponseValidator: incidentReportValidator.addSiteIncidentResponseValidator,
  updateSiteIncidentResponseValidator: incidentReportValidator.updateSiteIncidentResponseValidator,
  assignIncidentReportValidator: incidentReportValidator.assignIncidentReportValidator,

  // company leave policy validator
  companyLeavePolicyValidator: companyLeavePolicyValidator.companyLeavePolicyValidator,
  updateLeaveTypeValidator: companyLeavePolicyValidator.updateLeaveTypeValidator,

  // news validator
  newsValidator: newsValidator.newsValidator,

  // announcement validator
  announcementValidator: announcementValidator.announcementValidator,
  // penalty validator
  createPenaltyValidator: penaltyValidator.createPenaltyValidator,
  reviewPenaltyValidator: penaltyValidator.reviewPenaltyValidator,
  revokePenaltyValidator: penaltyValidator.revokePenaltyValidator,

  // selfie reminder validator
  sendSelfieReminderValidator: selfieReminderValidator.sendSelfieReminderValidator,
  uploadSelfieReminderValidator: selfieReminderValidator.uploadSelfieReminderValidator,
  reviewSelfieReminderValidator: selfieReminderValidator.reviewSelfieReminderValidator,
  revokeSelfieReminderValidator: selfieReminderValidator.revokeSelfieReminderValidator,
  assignPeerVerificationValidator: peerVerificationValidator.assignPeerVerificationValidator,
  reassignPeerVerificationValidator: peerVerificationValidator.reassignPeerVerificationValidator,
  closePeerVerificationValidator: peerVerificationValidator.closePeerVerificationValidator,
  submitPeerVerificationValidator: peerVerificationValidator.submitPeerVerificationValidator,
  sendNotificationCreateValidator: sendNotificationValidator.sendNotificationCreateValidator,
  sendEmailCreateValidator: sendEmailValidator.sendEmailCreateValidator,

  // selfie reminder setting validator
  selfieReminderSettingValidator: selfieReminderSettingValidator.selfieReminderSettingValidator,

  createAssetValidator: assetValidator.createAssetValidator,
  updateAssetValidator: assetValidator.updateAssetValidator,
  assetStatusValidator: assetValidator.assetStatusValidator,
  createAssignmentValidator: assetValidator.createAssignmentValidator,
  assignmentActionValidator: assetValidator.assignmentActionValidator,
  reassignGuardValidator: assetValidator.reassignGuardValidator,
  createAssetCategoryValidator: assetCategoryValidator.createAssetCategoryValidator,
  updateAssetCategoryValidator: assetCategoryValidator.updateAssetCategoryValidator,
  createIncidentTypeValidator: incidentTypeValidator.createIncidentTypeValidator,
  updateIncidentTypeValidator: incidentTypeValidator.updateIncidentTypeValidator,
  createPenaltyOptionValidator: penaltyOptionValidator.createPenaltyOptionValidator,
  updatePenaltyOptionValidator: penaltyOptionValidator.updatePenaltyOptionValidator,

  // Grace config validators
  createGraceConfigValidator: graceConfigValidator.createGraceConfigValidator,
  updateGraceConfigValidator: graceConfigValidator.updateGraceConfigValidator,

  // Guard group validators
  createGuardGroupValidator: guardGroupValidator.createGuardGroupValidator,
  updateGuardGroupValidator: guardGroupValidator.updateGuardGroupValidator,
  updateGuardGroupMembersValidator: guardGroupValidator.updateGuardGroupMembersValidator,
  addGuardGroupMemberValidator: guardGroupValidator.addGuardGroupMemberValidator,

  createDeliveryTypeValidator: deliveryTypeValidator.createDeliveryTypeValidator,
  updateDeliveryTypeValidator: deliveryTypeValidator.updateDeliveryTypeValidator,
  toggleDeliveryTypeStatusValidator: deliveryTypeValidator.toggleDeliveryTypeStatusValidator,
  createDeliveryValidator: deliveryValidator.createDeliveryValidator,
  acceptDeliveryValidator: deliveryValidator.acceptDeliveryValidator,
  receivedDeliveryValidator: deliveryValidator.receivedDeliveryValidator,
  reviewDeliveryValidator: deliveryValidator.reviewDeliveryValidator,
  closeDeliveryValidator: deliveryValidator.closeDeliveryValidator,
  assignDeliveryValidator: deliveryValidator.assignDeliveryValidator,
};
