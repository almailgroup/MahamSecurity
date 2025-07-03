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
import 'package:security_saas/src/presentation/ui/profile/options/complaint/update_complaint/logic/update_complaint_cubit.dart';
import 'package:security_saas/src/presentation/ui/profile/options/complaint/update_complaint/logic/update_complaint_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/edit_profile/widgets/widgets.dart';
import 'package:security_saas/src/presentation/ui/profile/widgets/profile_widgets.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/form_inputs/extra_field.dart';

class UpdateComplaintForm extends StatefulWidget {
  final ComplaintResponseData args;

  const UpdateComplaintForm({super.key, required this.args});

  @override
  State<UpdateComplaintForm> createState() => _UpdateComplaintFormState();
}

class _UpdateComplaintFormState extends State<UpdateComplaintForm> {
  late final TextEditingController _replyController;
  late final TextEditingController _documentController;

  late final FocusNode _replyFocusNode;
  late final FocusNode _documentFocusNode;
  late final FocusNode _complaintStatusFocusNode;

  @override
  void dispose() {
    _replyController.dispose();
    _documentController.dispose();

    _replyFocusNode.dispose();
    _documentFocusNode.dispose();
    _complaintStatusFocusNode.dispose();
    super.dispose();
  }

  @override
  void initState() {
    final cubit = context.read<UpdateComplaintCubit>();
    final state = cubit.state;
    final args = widget.args;
    _setEditData(cubit, args);
    _documentController = TextEditingController();
    _replyController = TextEditingController(text: args.reply ?? state.reply.value);

    _replyFocusNode = FocusNode();
    _documentFocusNode = FocusNode();
    _complaintStatusFocusNode = FocusNode();

    super.initState();
  }

  void _setEditData(UpdateComplaintCubit cubit, ComplaintResponseData args) {
    cubit.setData(
      complaintStatus: args.status?.name ?? '',
      reply: args.reply ?? '',
      selectImageList: args.replyDocuments?.map((e) => e.fileUrl).toList() ?? [],
      taskDocuments: args.replyDocuments ?? [],
    );
  }

  @override
  Widget build(BuildContext context) {
    final localizations = context.localizations;

    return AutofillGroup(
      child: Column(
        spacing: Spacing.medium,
        children: [
          InputFieldDecoration(
            labelText: localizations.complaintStatus,
            child: BlocSelector<UpdateComplaintCubit, UpdateComplaintState, ExtraInput>(
              selector: (state) => state.complaintStatus,
              builder: (context, gender) {
                final items = ComplaintStatus.values.map((value) => value.name).toList();
                return CustomDropDown(
                  items: items,
                  focus: _complaintStatusFocusNode,
                  dropDownPadding: false,
                  value: gender.value,
                  onChanged: (value) {
                    _replyFocusNode.requestFocus();
                    context.read<UpdateComplaintCubit>().onComplaintStatusChanged(value.toString());
                  },
                  hintText: localizations.updateStatus,
                );
              },
            ),
          ),

          ///reply
          InputFieldDecoration(
            labelText: localizations.reply,
            child: BlocSelector<UpdateComplaintCubit, UpdateComplaintState, ExtraInput>(
              selector: (state) => state.reply,
              builder: (context, value) {
                return CommonTextField(
                  controller: _replyController,
                  focusNode: _replyFocusNode,
                  maxLines: 5,
                  inputFormatters: [LengthLimitingTextInputFormatter(500)],
                  hintText: localizations.pleaseEnterYourReply,
                  textInputAction: TextInputAction.done,
                  onChanged: (value) => context.read<UpdateComplaintCubit>().onReplyChanged(value),
                  maxLength: 500,
                );
              },
            ),
          ),

          BlocSelector<
            UpdateComplaintCubit,
            UpdateComplaintState,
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
                            context.read<UpdateComplaintCubit>().removeFile(index);
                          },
                          selectImageList: filePathList,
                          onAddMoreDocuments: () {
                            if (filePathList.length < 6) {
                              storagePermission(context, () async {
                                List<dynamic>? files = await pickFiles(
                                  context: context,
                                  allowedExtensions: ['pdf', 'jpeg', 'jpg', 'png', 'webp', 'pdf'],
                                  allowMultiple: true,
                                  maxFileSizeMb: 30,
                                  maxFilesCount: 6,
                                  currentFileCount: filePathList.length,
                                );
                                if (context.mounted) {
                                  context.read<UpdateComplaintCubit>().addToFiles(files);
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
                                maxFileSizeMb: 30,
                                maxFilesCount: 6,
                                currentFileCount: filePathList.length,
                              );
                              if (context.mounted && (files).isNotEmpty) {
                                context.read<UpdateComplaintCubit>().addToFiles(files);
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
