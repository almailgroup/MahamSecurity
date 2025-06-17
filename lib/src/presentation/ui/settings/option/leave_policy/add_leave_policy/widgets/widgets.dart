import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_quill/flutter_quill.dart' as quill;
import 'package:flutter_quill/flutter_quill.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/data/services/network/request/leave_policy_request.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/common_input_field.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/settings/option/leave_policy/add_leave_policy/logic/add_leave_policy_cubit.dart';
import 'package:security_saas/src/presentation/ui/settings/option/leave_policy/add_leave_policy/logic/add_leave_policy_state.dart';
import 'package:security_saas/src/utils/form_inputs/extra_field.dart';

class AddLeavePolicyForm extends StatefulWidget {
  final LeavePolicyRequest args;

  const AddLeavePolicyForm({super.key, required this.args});

  @override
  State<AddLeavePolicyForm> createState() => _AddLeavePolicyFormState();
}

class _AddLeavePolicyFormState extends State<AddLeavePolicyForm> {
  late final FocusNode _leavePolicyFocusNode;

  @override
  void dispose() {
    _leavePolicyFocusNode.dispose();
    super.dispose();
  }

  @override
  void initState() {
    final cubit = context.read<AddLeavePolicyCubit>();
    cubit.setQuillControllerListener();

    _leavePolicyFocusNode = FocusNode();

    super.initState();
  }

  @override
  Widget build(BuildContext context) {
    final localizations = context.localizations;

    return AutofillGroup(
      child: Column(
        children: [
          InputFieldDecoration(
            labelText: localizations.describeYourLeavePolicy,
            child: BlocSelector<
              AddLeavePolicyCubit,
              AddLeavePolicyState,
              ({ExtraInput leavePolicy, quill.QuillController quillController})
            >(
              selector: (state) => (leavePolicy: state.leavePolicy, quillController: state.leavePolicyQuillController),
              builder: (context, value) {
                final quillController = value.quillController;
                return Column(
                  children: [
                    Container(
                      width: context.width,
                      decoration: BoxDecoration(
                        color: context.colorScheme.surfaceContainerHighest,
                        borderRadius: ShapeBorderRadius.medium,
                      ),
                      child: quill.QuillSimpleToolbar(
                        controller: quillController,

                        config: const quill.QuillSimpleToolbarConfig(
                          toolbarSectionSpacing: Spacing.small,
                          showUndo: false,
                          showRedo: false,
                          showFontSize: false,
                          showFontFamily: false,
                          showDividers: false,
                          showClipboardCopy: false,
                          showClipboardCut: false,
                          showClipboardPaste: false,
                          showLink: true,
                          showSearchButton: false,
                          showHeaderStyle: false,
                          showQuote: false,
                          showListCheck: false,
                          showCodeBlock: false,
                          showAlignmentButtons: false,
                          showClearFormat: false,
                          showStrikeThrough: false,
                          showIndent: false,
                          showSubscript: false,
                          showSuperscript: false,
                          showLeftAlignment: false,
                          showRightAlignment: false,
                          showCenterAlignment: false,
                          showInlineCode: false,
                          showColorButton: false,
                          showBackgroundColorButton: false,
                        ),
                      ),
                    ),
                    const Gap(Spacing.small),
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: Spacing.medium, vertical: Spacing.small),
                      height: context.height * 0.2,
                      decoration: BoxDecoration(
                        color: context.colorScheme.surfaceContainerHighest,
                        borderRadius: ShapeBorderRadius.medium,
                      ),
                      child: quill.QuillEditor.basic(
                        controller: quillController,
                        focusNode: _leavePolicyFocusNode,
                        config: quill.QuillEditorConfig(
                          linkActionPickerDelegate: (context, link, node) async {
                            final shouldLaunch = await showDialog<bool>(
                              context: context,
                              builder:
                                  (_) => AlertDialog(
                                    title: Text(context.localizations.openLink),
                                    content: Text(link),
                                    actions: [
                                      TextButton(
                                        onPressed: () => context.pop(false),
                                        child: Text(context.localizations.cancel),
                                      ),
                                      TextButton(
                                        onPressed: () => context.pop(true),
                                        child: Text(context.localizations.openLink),
                                      ),
                                    ],
                                  ),
                            );

                            return shouldLaunch == true ? LinkMenuAction.launch : LinkMenuAction.none;
                          },
                          customStyles: quill.DefaultStyles(
                            link: TextStyle(
                              color: context.colorScheme.primary,
                              decoration: TextDecoration.underline,
                              decorationColor: context.colorScheme.primary,
                            ),
                            placeHolder: const quill.DefaultTextBlockStyle(
                              TextStyle(fontSize: TextSize.label, color: Colors.grey),
                              HorizontalSpacing.zero,
                              VerticalSpacing.zero,
                              VerticalSpacing.zero,
                              null,
                            ),
                          ),
                          placeholder: localizations.pleaseEnterPolicy,
                        ),
                      ),
                    ),
                  ],
                );
              },
            ),
          ),
        ],
      ),
    );
  }
}
