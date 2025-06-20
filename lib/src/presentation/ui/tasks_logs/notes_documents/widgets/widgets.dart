import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/data/services/network/response/document_response_model.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/edit_profile/widgets/widgets.dart';
import 'package:security_saas/src/presentation/ui/profile/widgets/profile_widgets.dart';
import 'package:security_saas/src/presentation/ui/tasks_logs/notes_documents/logic/attach_notes_document_cubit.dart';
import 'package:security_saas/src/presentation/ui/tasks_logs/notes_documents/logic/attach_notes_document_state.dart';
import 'package:security_saas/src/utils/form_inputs/extra_field.dart';

class AttachNotesDocumentsForm extends StatefulWidget {
  const AttachNotesDocumentsForm({super.key});

  @override
  State<AttachNotesDocumentsForm> createState() => _AttachNotesDocumentsFormState();
}

class _AttachNotesDocumentsFormState extends State<AttachNotesDocumentsForm> {
  late final TextEditingController _notesController;
  late final TextEditingController _documentController;

  late final FocusNode _notesFocusNode;
  late final FocusNode _documentFocusNode;

  @override
  void dispose() {
    _notesController.dispose();
    _documentController.dispose();

    _notesFocusNode.dispose();
    _documentFocusNode.dispose();

    super.dispose();
  }

  @override
  void initState() {
    _notesController = TextEditingController();
    _documentController = TextEditingController();

    _notesFocusNode = FocusNode();
    _documentFocusNode = FocusNode();

    super.initState();
  }

  @override
  Widget build(BuildContext context) {
    final localizations = context.localizations;

    return AutofillGroup(
      child: Column(
        spacing: Spacing.small,
        children: [
          ///task notes
          InputFieldDecoration(
            labelText: localizations.notes,
            child: BlocSelector<AttachNotesDocumentsCubit, AttachNotesDocumentsState, ExtraInput>(
              selector: (state) => state.notes,
              builder: (context, userName) {
                return CommonTextField(
                  controller: _notesController,
                  focusNode: _notesFocusNode,
                  hintText: context.localizations.pleaseAddNotes,
                  textInputAction: TextInputAction.next,
                  inputFormatters: [LengthLimitingTextInputFormatter(500)],
                  maxLines: 5,
                  onChanged: (value) => context.read<AttachNotesDocumentsCubit>().onNotesChanged(value),
                  errorText: userName.getErrorMessage(context),
                  onEditingComplete: () => _documentFocusNode.requestFocus(),
                );
              },
            ),
          ),

          ///task documents
          BlocSelector<
            AttachNotesDocumentsCubit,
            AttachNotesDocumentsState,
            ({List<dynamic> filePathList, List<DocumentResponseModel> taskDocuments})
          >(
            selector: (state) => (filePathList: state.selectImageList, taskDocuments: state.taskDocuments),
            builder: (context, stateData) {
              final filePathList = stateData.filePathList;
              return InputFieldDecoration(
                labelText: localizations.taskDocuments,
                child:
                    filePathList.isNotEmpty
                        ? BuildFileGrid(
                          onDocumentTap: (filePath) {
                            context.push('${context.currentPath}/document-view', extra: filePath);
                          },
                          onRemoveFile: (index) {
                            context.read<AttachNotesDocumentsCubit>().removeFile(index);
                          },
                          selectImageList: filePathList,
                          onAddMoreDocuments: () {
                            if (filePathList.length < 6) {
                              storagePermission(context, () async {
                                List<dynamic>? files = await pickFiles(
                                  context: context,
                                  allowedExtensions: ['pdf', 'jpeg', 'jpg', 'png', 'webp', 'pdf'],
                                  allowMultiple: true,
                                  maxFilesCount: 6 - filePathList.length,
                                  maxFileSizeMb: 30,
                                );
                                if (context.mounted && (files).isNotEmpty) {
                                  context.read<AttachNotesDocumentsCubit>().addToFiles(files);
                                  FocusManager.instance.primaryFocus?.requestFocus(FocusNode());
                                }
                              });
                            } else {
                              showErrorMessage(context: context, content: context.localizations.fileCountLimit(6));
                            }
                          },
                        )
                        : CommonTextField(
                          controller: _documentController,
                          readOnly: true,
                          focusNode: _documentFocusNode,
                          hintText: localizations.uploadDocuments,
                          suffixIcon: SvgImageFromAsset(
                            SvgIcons.imageUpload,
                            color: context.colorScheme.onSurfaceVariant,
                            height: 20,
                            width: 20,
                          ),
                          onTap: () async {
                            storagePermission(context, () async {
                              List<dynamic>? files = await pickFiles(
                                context: context,
                                allowedExtensions: ['pdf', 'jpeg', 'jpg', 'png', 'webp'],
                                allowMultiple: true,
                                maxFilesCount: 6,
                                maxFileSizeMb: 30,
                              );
                              if (context.mounted && (files).isNotEmpty) {
                                context.read<AttachNotesDocumentsCubit>().addToFiles(files);
                                FocusManager.instance.primaryFocus?.requestFocus(FocusNode());
                              }
                            });
                          },
                          textInputAction: TextInputAction.done,
                        ),
              );
            },
          ),
        ],
      ),
    );
  }
}
