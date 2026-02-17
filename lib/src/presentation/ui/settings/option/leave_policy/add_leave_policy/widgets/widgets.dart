import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_quill/flutter_quill.dart' as quill;
import 'package:flutter_quill/flutter_quill.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/services/network/request/leave_policy_request.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/common_input_field.dart';
import 'package:security_saas/src/presentation/components/common_quill_editor.dart';
import 'package:security_saas/src/presentation/ui/settings/option/leave_policy/add_leave_policy/logic/add_leave_policy_cubit.dart';
import 'package:security_saas/src/presentation/ui/settings/option/leave_policy/add_leave_policy/logic/add_leave_policy_state.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/form_inputs/extra_field.dart';

import '../../../../../../logic/user_profile.dart';

class AddLeavePolicyForm extends StatefulWidget {
  final String title;
  final LeavePolicyRequest args;

  const AddLeavePolicyForm({super.key, required this.args, required this.title});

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
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);

    UserType? userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);

    return AutofillGroup(
      child: Column(
        children: [
          InputFieldDecoration(
            labelText: userType == UserType.guard ? (widget.title) : localizations.describeYourLeavePolicy,
            child:
                BlocSelector<
                  AddLeavePolicyCubit,
                  AddLeavePolicyState,
                  ({ExtraInput leavePolicy, quill.QuillController quillController})
                >(
                  selector: (state) =>
                      (leavePolicy: state.leavePolicy, quillController: state.leavePolicyQuillController),
                  builder: (context, value) {
                    final hasError = (value.leavePolicy.getErrorMessage(context) ?? '').isNotEmpty;
                    return CommonQuillEditor(
                      showToolbar: userType != UserType.guard,
                      onlyRead: userType == UserType.guard,
                      controller: value.quillController,
                      heightFraction: userType == UserType.guard ? 0.8 : 0.2,
                      focusNode: _leavePolicyFocusNode,
                      placeholder: userType == UserType.guard ? '' : localizations.pleaseEnterPolicy,
                      hasError: hasError,
                      errorText: value.leavePolicy.getErrorMessage(context),
                      linkActionPickerDelegate: (ctx, link, node) async {
                        final shouldLaunch = await showDialog<bool>(
                          context: ctx,
                          builder: (_) => AlertDialog(
                            title: Text(ctx.localizations.openLink),
                            content: Text(link),
                            actions: [
                              TextButton(onPressed: () => ctx.pop(false), child: Text(ctx.localizations.cancel)),
                              TextButton(onPressed: () => ctx.pop(true), child: Text(ctx.localizations.openLink)),
                            ],
                          ),
                        );
                        return shouldLaunch == true ? LinkMenuAction.launch : LinkMenuAction.none;
                      },
                    );
                  },
                ),
          ),
        ],
      ),
    );
  }
}
