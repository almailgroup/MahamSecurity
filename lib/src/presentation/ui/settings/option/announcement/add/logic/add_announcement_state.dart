import 'package:equatable/equatable.dart';
import 'package:flutter_quill/flutter_quill.dart' as quill;
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/model/send_notification_role_data.dart';
import 'package:security_saas/src/data/services/network/response/document_response_model.dart';
import 'package:security_saas/src/data/services/network/response/news_response_data.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/form_inputs/extra_field.dart';

/// The languages a news/announcement item must be filled in before it can be published.
const List<String> newsFormLanguageCodes = ['en', 'ar', 'hi', 'ur'];

/// Id used to represent "All roles" when targeting a company's roles.
const String allRolesId = 'all';

class NewsLanguageContentInput extends Equatable {
  NewsLanguageContentInput({
    this.title = const ExtraInput.pure(),
    this.description = const ExtraInput.pure(),
    quill.QuillController? quillController,
  }) : quillController = quillController ?? quill.QuillController.basic();

  final ExtraInput title;
  final ExtraInput description;
  final quill.QuillController quillController;

  bool get isValid => title.isValid && description.isValid;

  NewsLanguageContentInput copyWith({
    ExtraInput? title,
    ExtraInput? description,
    quill.QuillController? quillController,
  }) {
    return NewsLanguageContentInput(
      title: title ?? this.title,
      description: description ?? this.description,
      quillController: quillController ?? this.quillController,
    );
  }

  @override
  List<Object?> get props => [title, description, quillController];
}

final class AddAnnouncementState extends Equatable {
  AddAnnouncementState({
    this.args,
    Map<String, NewsLanguageContentInput>? contents,
    this.targetType = UserType.company,
    this.selectedRoleIds = const [],
    this.rolesList = const [],
    this.rolesLoading = false,
    this.selectImageList = const [],
    this.removeSelectImageList = const [],
    this.existingDocuments = const [],
    this.uploadedDocuments = const [],
    this.isDocumentsProcessing = false,
    this.status = const ProgressStatus.initial(),
  }) : contents = contents ?? {for (final code in newsFormLanguageCodes) code: NewsLanguageContentInput()};

  final NewsData? args;
  final Map<String, NewsLanguageContentInput> contents;
  final UserType targetType;
  final List<String> selectedRoleIds;
  final List<SendNotificationRoleData> rolesList;
  final bool rolesLoading;
  final List<dynamic> selectImageList;
  final List<dynamic> removeSelectImageList;
  final List<DocumentResponseModel> existingDocuments;
  final List<dynamic> uploadedDocuments;
  final bool isDocumentsProcessing;
  final ProgressStatus<bool> status;

  bool get isEditMode => args != null;

  bool get isContentsValid => newsFormLanguageCodes.every((code) => contents[code]?.isValid ?? false);

  bool get isTargetSelectionValid => targetType != UserType.company || selectedRoleIds.isNotEmpty;

  bool get isValid => isContentsValid && isTargetSelectionValid && !isDocumentsProcessing;

  AddAnnouncementState copyWith({
    NewsData? args,
    Map<String, NewsLanguageContentInput>? contents,
    UserType? targetType,
    List<String>? selectedRoleIds,
    List<SendNotificationRoleData>? rolesList,
    bool? rolesLoading,
    List<dynamic>? selectImageList,
    List<dynamic>? removeSelectImageList,
    List<DocumentResponseModel>? existingDocuments,
    List<dynamic>? uploadedDocuments,
    bool? isDocumentsProcessing,
    ProgressStatus<bool>? status,
  }) {
    return AddAnnouncementState(
      args: args ?? this.args,
      contents: contents ?? this.contents,
      targetType: targetType ?? this.targetType,
      selectedRoleIds: selectedRoleIds ?? this.selectedRoleIds,
      rolesList: rolesList ?? this.rolesList,
      rolesLoading: rolesLoading ?? this.rolesLoading,
      selectImageList: selectImageList ?? this.selectImageList,
      removeSelectImageList: removeSelectImageList ?? this.removeSelectImageList,
      existingDocuments: existingDocuments ?? this.existingDocuments,
      uploadedDocuments: uploadedDocuments ?? this.uploadedDocuments,
      isDocumentsProcessing: isDocumentsProcessing ?? this.isDocumentsProcessing,
      status: status ?? this.status,
    );
  }

  @override
  List<Object?> get props => [
    args,
    contents,
    targetType,
    selectedRoleIds,
    rolesList,
    rolesLoading,
    selectImageList,
    removeSelectImageList,
    existingDocuments,
    uploadedDocuments,
    isDocumentsProcessing,
    status,
  ];
}
