import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/data/services/network/response/complaint_response_data.dart';
import 'package:security_saas/src/data/services/network/response/document_response_model.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/complaint/add_complaint/logic/add_complaint_cubit.dart';
import 'package:security_saas/src/presentation/ui/profile/options/complaint/add_complaint/logic/add_complaint_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/edit_profile/widgets/widgets.dart';
import 'package:security_saas/src/presentation/ui/profile/widgets/profile_widgets.dart';
import 'package:security_saas/src/utils/form_inputs/extra_field.dart';

class AddComplaintForm extends StatefulWidget {
  const AddComplaintForm({super.key, required this.args});

  final ComplaintResponseData args;

  @override
  State<AddComplaintForm> createState() => _AddComplaintFormState();
}

class _AddComplaintFormState extends State<AddComplaintForm> {
  late final TextEditingController _titleController;
  late final TextEditingController _descriptionController;
  late final TextEditingController _documentController;
  late final FocusNode _titleFocusNode;
  late final FocusNode _descriptionFocusNode;
  late final FocusNode _documentFocusNode;

  @override
  void initState() {
    final cubit = context.read<AddComplaintCubit>();
    final state = cubit.state;
    final args = widget.args;
    final isEdit = args.id != null;
    if (isEdit) {
      cubit.setData(
        title: args.subject ?? '',
        description: args.description ?? '',
        selectImageList: args.documents?.map((e) => e.fileUrl).toList() ?? [],
        taskDocuments: args.documents ?? [],
      );
    }
    _titleController = TextEditingController(text: isEdit ? args.subject ?? '' : state.title.value);
    _descriptionController = TextEditingController(text: isEdit ? args.description ?? '' : state.description.value);
    _documentController = TextEditingController();
    _titleFocusNode = FocusNode();
    _descriptionFocusNode = FocusNode();
    _documentFocusNode = FocusNode();
    super.initState();
  }

  @override
  void dispose() {
    _titleController.dispose();
    _descriptionController.dispose();
    _documentController.dispose();
    _titleFocusNode.dispose();
    _descriptionFocusNode.dispose();
    _documentFocusNode.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    return AutofillGroup(
      child: Column(
        spacing: Spacing.medium,
        children: [
          InputFieldDecoration(
            labelText: l10n.title,
            child: BlocSelector<AddComplaintCubit, AddComplaintState, ExtraInput>(
              selector: (state) => state.title,
              builder: (context, title) {
                return CommonTextField(
                  controller: _titleController,
                  focusNode: _titleFocusNode,
                  hintText: l10n.pleaseEnterTitle,
                  onChanged: context.read<AddComplaintCubit>().onTitleChanged,
                  onEditingComplete: () => _descriptionFocusNode.requestFocus(),
                  errorText: title.getErrorMessage(context),
                );
              },
            ),
          ),
          InputFieldDecoration(
            labelText: l10n.description,
            child: BlocSelector<AddComplaintCubit, AddComplaintState, ExtraInput>(
              selector: (state) => state.description,
              builder: (context, description) {
                return CommonTextField(
                  controller: _descriptionController,
                  focusNode: _descriptionFocusNode,
                  maxLines: 5,
                  maxLength: 500,
                  inputFormatters: [LengthLimitingTextInputFormatter(500)],
                  hintText: l10n.pleaseEnterDescription,
                  onChanged: context.read<AddComplaintCubit>().onDescriptionChanged,
                  errorText: description.getErrorMessage(context),
                );
              },
            ),
          ),
          BlocSelector<
            AddComplaintCubit,
            AddComplaintState,
            ({List<dynamic> filePathList, List<DocumentResponseModel> taskDocuments})
          >(
            selector: (state) => (filePathList: state.selectImageList, taskDocuments: state.taskDocuments),
            builder: (context, stateData) {
              final filePathList = stateData.filePathList;
              return InputFieldDecoration(
                labelText: l10n.uploadDocuments,
                child: filePathList.isNotEmpty
                    ? BuildFileGrid(
                        onDocumentTap: (filePath) => context.push('${context.currentPath}/document-view', extra: filePath),
                        onRemoveFile: (index) => context.read<AddComplaintCubit>().removeFile(index),
                        selectImageList: filePathList,
                        onAddMoreDocuments: () {
                          if (filePathList.length < 6) {
                            storagePermission(context, () async {
                              final files = await pickFiles(
                                context: context,
                                allowedExtensions: ['pdf', 'jpeg', 'jpg', 'png', 'webp'],
                                allowMultiple: true,
                                maxFileSizeMb: 30,
                                maxFilesCount: 6,
                                currentFileCount: filePathList.length,
                              );
                              if (context.mounted) {
                                context.read<AddComplaintCubit>().addToFiles(files);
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
                        focusNode: _documentFocusNode,
                        readOnly: true,
                        hintText: l10n.uploadDocuments,
                        suffixIcon: SvgImageFromAsset(
                          SvgIcons.icnUploadImage,
                          color: context.colorScheme.onSurface,
                          height: 20,
                          width: 20,
                        ),
                        onTap: () async {
                          storagePermission(context, () async {
                            final files = await pickFiles(
                              context: context,
                              allowedExtensions: ['pdf', 'jpeg', 'jpg', 'png', 'webp'],
                              allowMultiple: true,
                              maxFileSizeMb: 30,
                              maxFilesCount: 6,
                              currentFileCount: filePathList.length,
                            );
                            if (context.mounted && files.isNotEmpty) {
                              context.read<AddComplaintCubit>().addToFiles(files);
                              FocusManager.instance.primaryFocus?.requestFocus(FocusNode());
                            }
                          });
                        },
                      ),
              );
            },
          ),
        ],
      ),
    );
  }
}
