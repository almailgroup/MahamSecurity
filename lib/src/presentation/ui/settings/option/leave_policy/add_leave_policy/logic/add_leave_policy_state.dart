import 'package:equatable/equatable.dart';
import 'package:flutter_quill/flutter_quill.dart' as quill;
import 'package:formz/formz.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/services/network/request/leave_policy_request.dart';
import 'package:security_saas/src/utils/form_inputs/extra_field.dart';

final class AddLeavePolicyState extends Equatable with FormzMixin {
  final ExtraInput leavePolicy;
  final LeavePolicyRequest? args;
  final quill.QuillController leavePolicyQuillController;

  final ProgressStatus<bool> status;

  const AddLeavePolicyState({
    this.leavePolicy = const ExtraInput.pure(),
    this.args,
    this.status = const ProgressStatus.initial(),
    required this.leavePolicyQuillController,
  });

  @override
  // TODO: implement props
  List<Object?> get props => [leavePolicy, status, args, leavePolicyQuillController];

  @override
  List<FormzInput<Object, Object?>> get inputs => [leavePolicy];

  AddLeavePolicyState copyWith({
    ExtraInput? leavePolicy,
    LeavePolicyRequest? args,
    quill.QuillController? leavePolicyQuillController,
    ProgressStatus<bool>? status,
  }) {
    return AddLeavePolicyState(
      leavePolicy: leavePolicy ?? this.leavePolicy,
      args: args ?? this.args,
      leavePolicyQuillController: leavePolicyQuillController ?? this.leavePolicyQuillController,
      status: status ?? this.status,
    );
  }
}
