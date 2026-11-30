import 'package:common_extensions/common_extensions.dart';
import 'package:file_picker/file_picker.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:image_picker/image_picker.dart';
import 'package:path/path.dart' as p;
import 'package:security_saas/src/data/model/send_notification_role_data.dart';
import 'package:security_saas/src/data/services/network/request/request.dart';
import 'package:security_saas/src/data/services/network/response/site_supervisor_response.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/edit_profile/widgets/widgets.dart';
import 'package:security_saas/src/presentation/ui/profile/widgets/document_view.dart';
import 'package:security_saas/src/presentation/ui/profile/widgets/profile_widgets.dart';
import 'package:security_saas/src/presentation/ui/settings/option/send_email/add/logic/send_email_form_cubit.dart';
import 'package:security_saas/src/presentation/ui/settings/option/send_email/add/logic/send_email_form_state.dart';
import 'package:security_saas/src/presentation/ui/settings/option/send_email/widgets/widgets.dart';
import 'package:security_saas/src/presentation/ui/settings/option/send_notification/add/widgets/widgets.dart';
import 'package:security_saas/src/utils/form_inputs/extra_field.dart';

import '../../../../../../../data/data.dart';

const int maxEmailAttachments = 6;
const List<String> emailAttachmentExtensions = ['pdf', 'jpeg', 'jpg', 'png', 'webp'];

Future<List<dynamic>> validateEmailAttachmentFiles(
  BuildContext context,
  List<dynamic> files, {
  required int currentFileCount,
  int maxFileSizeMb = 30,
}) async {
  final unsupportedFiles = <dynamic>[];
  final overSizedFiles = <dynamic>[];
  final validFiles = <dynamic>[];

  for (final file in files) {
    String? fileExtension;
    int? fileSizeBytes;
    var hasData = false;

    if (file is PlatformFile) {
      fileExtension = file.extension?.toLowerCase();
      fileSizeBytes = file.size;
      hasData = file.bytes != null || file.path != null;
    } else if (file is XFile) {
      fileExtension = p.extension(file.path).replaceFirst('.', '').toLowerCase();
      fileSizeBytes = await file.length();
      hasData = file.path.isNotEmpty;
    }

    if (fileExtension == null || !emailAttachmentExtensions.contains(fileExtension)) {
      unsupportedFiles.add(file);
    } else if (fileSizeBytes != null && (fileSizeBytes / (1024 * 1024)) > maxFileSizeMb) {
      overSizedFiles.add(file);
    } else if (hasData) {
      validFiles.add(file);
    }
  }

  if (unsupportedFiles.isNotEmpty && context.mounted) {
    showErrorMessage(context: context, content: context.localizations.filesUnsupportedTypeDesc);
  }

  if (overSizedFiles.isNotEmpty && context.mounted) {
    showErrorMessage(context: context, content: context.localizations.fileSizeLimit(maxFileSizeMb));
  }

  final remainingSlots = maxEmailAttachments - currentFileCount;
  if (validFiles.length > remainingSlots && context.mounted) {
    showErrorMessage(context: context, content: context.localizations.fileCountLimit(maxEmailAttachments));
    return validFiles.take(remainingSlots).toList();
  }

  return validFiles;
}

Future<void> processPickedEmailAttachments(
  BuildContext context,
  List<dynamic> files, {
  required int currentFileCount,
}) async {
  if (!context.mounted) return;

  final cubit = context.read<SendEmailFormCubit>();
  cubit.setDocumentsProcessing(true);
  try {
    final validFiles = await validateEmailAttachmentFiles(context, files, currentFileCount: currentFileCount);
    if (validFiles.isNotEmpty && context.mounted) {
      await cubit.processPickedDocuments(validFiles);
    }
  } finally {
    if (context.mounted) {
      cubit.setDocumentsProcessing(false);
    }
  }
}

Future<void> pickEmailAttachments(BuildContext context, {required int currentFileCount}) {
  return onPickDocuments(
    context,
    currentFileCount: currentFileCount,
    maxFilesCount: maxEmailAttachments,
    onFilesPicked: (files) => processPickedEmailAttachments(context, files, currentFileCount: currentFileCount),
  );
}

class SendEmailForm extends StatefulWidget {
  const SendEmailForm({super.key});

  @override
  State<SendEmailForm> createState() => _SendEmailFormState();
}

class _SendEmailFormState extends State<SendEmailForm> with TickerProviderStateMixin {
  late final TabController _subjectTabController;
  late final TabController _descTabController;
  late final TextEditingController _subjectController;
  late final TextEditingController _documentController;
  late final FocusNode _descriptionFocusNode;
  late String _currentSubjectLangCode;
  late String _currentDescLangCode;

  @override
  void initState() {
    super.initState();
    _currentSubjectLangCode = kFormLanguageCodes.first;
    _currentDescLangCode = kFormLanguageCodes.first;
    _subjectTabController = TabController(length: kFormLanguageCodes.length, vsync: this);
    _descTabController = TabController(length: kFormLanguageCodes.length, vsync: this);
    _subjectController = TextEditingController();
    _documentController = TextEditingController();
    _descriptionFocusNode = FocusNode();
    WidgetsBinding.instance.addPostFrameCallback((_) => _syncSubject(context.read<SendEmailFormCubit>().state),);
  }

  @override
  void dispose() {
    _subjectTabController.dispose();
    _descTabController.dispose();
    _subjectController.dispose();
    _documentController.dispose();
    _descriptionFocusNode.dispose();
    super.dispose();
  }

  void _syncSubject(SendEmailFormState state) {
    _subjectController.text = state.contents[_currentSubjectLangCode]?.subject.value ?? '';
  }

  void _onSubjectLanguageChanged(String langCode) {
    setState(() {
      _currentSubjectLangCode = langCode;
      _currentDescLangCode = langCode;
      _syncSubject(context.read<SendEmailFormCubit>().state);
    });
  }

  void _onDescLanguageChanged(String langCode) {
    setState(() => _currentDescLangCode = langCode);
  }

  String? _subjectErrorText(BuildContext context, ExtraInput input) {
    if (input.isPure || input.error == null) return null;
    if (input.error == ExtraInputError.minLength) {
      return context.localizations.subjectMinLengthError(input.minLength);
    }
    return input.getErrorMessage(context);
  }

  String? _descriptionErrorText(BuildContext context, ExtraInput input) {
    if (input.isPure || input.error == null) return null;
    if (input.error == ExtraInputError.minLength) {
      return context.localizations.descriptionMinLengthError(input.minLength);
    }
    return input.getErrorMessage(context);
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final cubit = context.read<SendEmailFormCubit>();

    return BlocBuilder<SendEmailFormCubit, SendEmailFormState>(
      builder: (context, state) {
        final subjectContent = state.contents[_currentSubjectLangCode];
        final isCompanyTarget = state.targetType == SendTargetType.company;
        final isGuardTarget = state.targetType == SendTargetType.guard;
        final isSiteSupervisorTarget = state.targetType == SendTargetType.siteSupervisor;
        final targetOptions = [l10n.companyLabel, l10n.sitesManagement, l10n.siteSupervisor, l10n.employee];
        final targetLabel = sendEmailTargetLabel(l10n, state.targetType.value);
        final filePathList = state.selectImageList;

        return Column(
          spacing: Spacing.medium,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            InputFieldDecoration(
              labelText: '${l10n.visibleTo} *',
              child: CustomDropDown<String>(
                items: targetOptions,
                value: targetLabel,
                dropDownPadding: false,
                hintText: '',
                onChanged: (value) {
                  if (value == null) return;
                  SendTargetType type = SendTargetType.company;
                  if (value == l10n.sitesManagement) type = SendTargetType.siteManagement;
                  if (value == l10n.siteSupervisor) type = SendTargetType.siteSupervisor;
                  if (value == l10n.employee) type = SendTargetType.guard;
                  cubit.onTargetTypeChanged(type);
                },
              ),
            ),
            if (isCompanyTarget)
              InputFieldDecoration(
                labelText: '${l10n.roles} *',
                child: MultiSelectField<SendNotificationRoleData>(
                  items: state.rolesList,
                  selectedIds: state.selectedRoleIds,
                  idOf: (item) => item.id,
                  labelOf: (item) => item.roleName ?? '',
                  loading: state.rolesLoading,
                  hintText: l10n.selectRoles,
                  dialogTitle: l10n.selectRoles,
                  noDataText: l10n.noRolesAvailable,
                  onChanged: cubit.onRolesChanged,
                ),
              )
            else if (isGuardTarget)
              InputFieldDecoration(
                labelText: '${l10n.selectEmployee} *',
                child: MultiSelectField<GuardResponseData>(
                  items: state.guardsList,
                  selectedIds: state.selectedGuardIds,
                  idOf: (item) => item.id ?? '',
                  labelOf: (item) => item.name ?? '-',
                  loading: state.guardsLoading,
                  hintText: l10n.selectEmployee,
                  dialogTitle: l10n.selectEmployee,
                  noDataText: l10n.noEmployeesFound,
                  onChanged: cubit.onGuardsChanged,
                ),
              )
            else if (isSiteSupervisorTarget)
              InputFieldDecoration(
                labelText: '${l10n.siteSupervisor} *',
                child: MultiSelectField<SiteSupervisorListItem>(
                  items: state.supervisorsList,
                  selectedIds: state.selectedSiteIds,
                  idOf: (item) => item.id,
                  labelOf: (item) => item.name ?? '-',
                  loading: state.supervisorsLoading,
                  hintText: l10n.siteSupervisor,
                  dialogTitle: l10n.siteSupervisor,
                  noDataText: l10n.siteSupervisorList,
                  onChanged: cubit.onSitesChanged,
                ),
              )
            else
              InputFieldDecoration(
                labelText: '${l10n.sitesManagement} *',
                child: MultiSelectField<SiteData>(
                  items: state.sitesList,
                  selectedIds: state.selectedSiteIds,
                  idOf: (item) => item.id,
                  labelOf: (item) => item.name ?? '-',
                  loading: state.sitesLoading,
                  hintText: l10n.sitesManagement,
                  dialogTitle: l10n.sitesManagement,
                  noDataText: l10n.noSiteAvailable,
                  onChanged: cubit.onSitesChanged,
                ),
              ),

            // ── Multi-language Subject + Description (common widget) ────────
            MultiLanguageContentField(
              shareLanguageTabs: true,
              titleTabController: _subjectTabController,
              titleController: _subjectController,
              currentTitleLangCode: _currentSubjectLangCode,
              onTitleLanguageChanged: _onSubjectLanguageChanged,
              onTitleChanged: (value) => cubit.onSubjectChanged(_currentSubjectLangCode, value),
              titleLabel: l10n.subject,
              // Description (independent)
              descTabController: _descTabController,
              currentDescLangCode: _currentDescLangCode,
              onDescLanguageChanged: _onDescLanguageChanged,
              quillControllers: {
                for (final code in kFormLanguageCodes)
                  code: state.contents[code]!.quillController,
              },
              descFocusNode: _descriptionFocusNode,
              titleHasError: subjectContent != null && !subjectContent.subject.isPure && subjectContent.subject.error != null,
              titleErrorText: subjectContent == null ? null : _subjectErrorText(context, subjectContent.subject),
              descHasError: () {
                final dc = state.contents[_currentDescLangCode];
                return dc != null && !dc.description.isPure && dc.description.error != null;
              }(),
              descErrorText: () {
                final dc = state.contents[_currentDescLangCode];
                return dc == null ? null : _descriptionErrorText(context, dc.description);
              }(),
            ),

            InputFieldDecoration(
              labelText: l10n.attachments(filePathList.length),
              child: filePathList.isNotEmpty
                  ? BuildFileGrid(
                      onDocumentTap: (filePath) => Navigator.of(context, rootNavigator: true).push<void>(
                        MaterialPageRoute(builder: (_) => DocumentView(filePath: filePath)),
                      ),
                      onRemoveFile: cubit.removeFile,
                      selectImageList: filePathList,
                      onAddMoreDocuments: () => pickEmailAttachments(context, currentFileCount: filePathList.length),
                    )
                  : CommonTextField(
                      controller: _documentController,
                      readOnly: true,
                      hintText: l10n.uploadDocuments,
                      suffixIcon: SvgImageFromAsset(
                        SvgIcons.icnUploadImage,
                        color: context.colorScheme.onSurface,
                        height: 20,
                        width: 20,
                      ),
                      onTap: () => pickEmailAttachments(context, currentFileCount: filePathList.length),
                    ),
            ),
          ],
        );
      },
    );
  }
}
