import 'package:equatable/equatable.dart';
import 'package:flutter/cupertino.dart';
import 'package:flutter_quill/flutter_quill.dart' as quill;
import 'package:flutter_quill_delta_from_html/parser/html_to_delta.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/model/send_notification_role_data.dart';
import 'package:security_saas/src/data/model/site_list_model.dart';
import 'package:security_saas/src/data/services/network/request/request.dart';
import 'package:security_saas/src/data/services/network/response/guard_response_data.dart';
import 'package:security_saas/src/data/services/network/response/site_supervisor_response.dart';
import 'package:security_saas/src/utils/form_inputs/extra_field.dart';

/// The languages a broadcast email must be filled in before it can be sent.
const List<String> sendEmailLanguageCodes = ['en', 'ar', 'hi', 'ur'];

class EmailLanguageContentInput extends Equatable {
  EmailLanguageContentInput({
    this.subject = const ExtraInput.pure(),
    this.description = const ExtraInput.pure(),
    quill.QuillController? quillController,
  }) : quillController = quillController ?? quill.QuillController.basic();

  final ExtraInput subject;
  final ExtraInput description;
  final quill.QuillController quillController;

  bool get isValid => subject.isValid && description.isValid;

  EmailLanguageContentInput copyWith({
    ExtraInput? subject,
    ExtraInput? description,
    quill.QuillController? quillController,
  }) {
    return EmailLanguageContentInput(
      subject: subject ?? this.subject,
      description: description ?? this.description,
      quillController: quillController ?? this.quillController,
    );
  }

  @override
  List<Object?> get props => [subject, description, quillController];
}
//CHANGE TO TRUE TO PREFILL THE FORM WITH SOME VALUES
const bool kDebugPrefillEmailForm = false;

final class SendEmailFormState extends Equatable {
  SendEmailFormState({
    this.targetType = SendTargetType.company,
    Map<String, EmailLanguageContentInput>? contents,
    this.selectedRoleIds = const [],
    this.selectedSiteIds = const [],
    this.selectedGuardIds = const [],
    this.rolesList = const [],
    this.sitesList = const [],
    this.supervisorsList = const [],
    this.guardsList = const [],
    this.rolesLoading = false,
    this.sitesLoading = false,
    this.supervisorsLoading = false,
    this.guardsLoading = false,
    this.selectImageList = const [],
    this.isDocumentsProcessing = false,
    this.status = const ProgressStatus.initial(),
  }) : contents = contents ?? (kDebugPrefillEmailForm ? {
         'en': EmailLanguageContentInput(
           subject: const ExtraInput.dirty('Account Update', atleastOneLetter: true, minLength: 5, maxLength: 150),
           description: const ExtraInput.dirty('Your account email has been changed.Verify please.', atleastOneLetter: true, minLength: 10),
           quillController: quill.QuillController(
             document: quill.Document.fromDelta(
               HtmlToDelta().convert(
                 '<p><strong>Your account email has been changed.Verify please.</strong></p>',
                 transformTableAsEmbed: false,
               ),
             ),
             selection: const TextSelection.collapsed(offset: 0),
           ),
         ),
         'ar': EmailLanguageContentInput(
           subject: const ExtraInput.dirty('تحديث الحساب', atleastOneLetter: true, minLength: 5, maxLength: 150),
           description: const ExtraInput.dirty('تم تغيير البريد الإلكتروني لحسابك. يرجى التحقق.', atleastOneLetter: true, minLength: 10),
           quillController: quill.QuillController(
             document: quill.Document.fromDelta(
               HtmlToDelta().convert(
                 '<ol><li>تم تغيير البريد الإلكتروني لحسابك. يرجى التحقق.</li></ol><p><br></p><p><br></p>',
                 transformTableAsEmbed: false,
               ),
             ),
             selection: const TextSelection.collapsed(offset: 0),
           ),
         ),
         'hi': EmailLanguageContentInput(
           subject: const ExtraInput.dirty('खाता अपडेट', atleastOneLetter: true, minLength: 5, maxLength: 150),
           description: const ExtraInput.dirty('आपके खाते का ईमेल बदल दिया गया है। कृपया सत्यापित करें।', atleastOneLetter: true, minLength: 10),
           quillController: quill.QuillController(
             document: quill.Document.fromDelta(
               HtmlToDelta().convert(
                 '<p>आपके खाते का ईमेल बदल दिया गया है। कृपया सत्यापित करें।</p>',
                 transformTableAsEmbed: false,
               ),
             ),
             selection: const TextSelection.collapsed(offset: 0),
           ),
         ),
         'ur': EmailLanguageContentInput(
           subject: const ExtraInput.dirty('اکاؤنٹ کی اپ ڈیٹ', atleastOneLetter: true, minLength: 5, maxLength: 150),
           description: const ExtraInput.dirty('آپ کے اکاؤنٹ کا ای میل تبدیل کر دیا گیا ہے۔ براہ کرم تصدیق کریں۔', atleastOneLetter: true, minLength: 10),
           quillController: quill.QuillController(
             document: quill.Document.fromDelta(
               HtmlToDelta().convert(
                 '<ol><li><strong><em>آپ کے اکاؤنٹ کا ای میل تبدیل کر دیا گیا ہے۔ براہ کرم تصدیق کریں۔</em></strong></li></ol><p><br></p><p><br></p>',
                 transformTableAsEmbed: false,
               ),
             ),
             selection: const TextSelection.collapsed(offset: 0),
           ),
         ),
       } : {
         for (final code in sendEmailLanguageCodes) code: EmailLanguageContentInput(),
       });

  final SendTargetType targetType;
  final Map<String, EmailLanguageContentInput> contents;
  final List<String> selectedRoleIds;
  final List<String> selectedSiteIds;
  final List<String> selectedGuardIds;
  final List<SendNotificationRoleData> rolesList;
  final List<SiteData> sitesList;
  final List<SiteSupervisorListItem> supervisorsList;
  final List<GuardResponseData> guardsList;
  final bool rolesLoading;
  final bool sitesLoading;
  final bool supervisorsLoading;
  final bool guardsLoading;
  final List<dynamic> selectImageList;
  final bool isDocumentsProcessing;
  final ProgressStatus<bool> status;

  bool get isContentsValid => sendEmailLanguageCodes.every((code) => contents[code]?.isValid ?? false);

  bool get isTargetSelectionValid {
    if (targetType == SendTargetType.company) return selectedRoleIds.isNotEmpty;
    if (targetType == SendTargetType.guard) return selectedGuardIds.isNotEmpty;
    if (targetType.usesSiteIds) return selectedSiteIds.isNotEmpty;
    return false;
  }

  bool get isValid => isContentsValid && isTargetSelectionValid && !isDocumentsProcessing;

  SendEmailFormState copyWith({
    SendTargetType? targetType,
    Map<String, EmailLanguageContentInput>? contents,
    List<String>? selectedRoleIds,
    List<String>? selectedSiteIds,
    List<String>? selectedGuardIds,
    List<SendNotificationRoleData>? rolesList,
    List<SiteData>? sitesList,
    List<SiteSupervisorListItem>? supervisorsList,
    List<GuardResponseData>? guardsList,
    bool? rolesLoading,
    bool? sitesLoading,
    bool? supervisorsLoading,
    bool? guardsLoading,
    List<dynamic>? selectImageList,
    bool? isDocumentsProcessing,
    ProgressStatus<bool>? status,
  }) {
    return SendEmailFormState(
      targetType: targetType ?? this.targetType,
      contents: contents ?? this.contents,
      selectedRoleIds: selectedRoleIds ?? this.selectedRoleIds,
      selectedSiteIds: selectedSiteIds ?? this.selectedSiteIds,
      selectedGuardIds: selectedGuardIds ?? this.selectedGuardIds,
      rolesList: rolesList ?? this.rolesList,
      sitesList: sitesList ?? this.sitesList,
      supervisorsList: supervisorsList ?? this.supervisorsList,
      guardsList: guardsList ?? this.guardsList,
      rolesLoading: rolesLoading ?? this.rolesLoading,
      sitesLoading: sitesLoading ?? this.sitesLoading,
      supervisorsLoading: supervisorsLoading ?? this.supervisorsLoading,
      guardsLoading: guardsLoading ?? this.guardsLoading,
      selectImageList: selectImageList ?? this.selectImageList,
      isDocumentsProcessing: isDocumentsProcessing ?? this.isDocumentsProcessing,
      status: status ?? this.status,
    );
  }

  @override
  List<Object?> get props => [
    targetType,
    contents,
    selectedRoleIds,
    selectedSiteIds,
    selectedGuardIds,
    rolesList,
    sitesList,
    supervisorsList,
    guardsList,
    rolesLoading,
    sitesLoading,
    supervisorsLoading,
    guardsLoading,
    selectImageList,
    isDocumentsProcessing,
    status,
  ];
}
