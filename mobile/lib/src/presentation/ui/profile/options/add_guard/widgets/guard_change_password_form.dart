import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/common_input_field.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/utils/form_inputs.dart';

import '../logic/guard_change_password_cubit.dart';
import '../logic/guard_change_password_state.dart';

class GuardChangePasswordForm extends StatefulWidget {
  const GuardChangePasswordForm({super.key});

  @override
  State<GuardChangePasswordForm> createState() => _GuardChangePasswordFormState();
}

class _GuardChangePasswordFormState extends State<GuardChangePasswordForm> {
  late final TextEditingController _newPasswordController;
  late final TextEditingController _confirmPasswordController;
  late final FocusNode _newPasswordFocusNode;
  late final FocusNode _confirmPasswordFocusNode;

  @override
  void initState() {
    super.initState();

    final state = context.read<GuardChangePasswordCubit>().state;
    _newPasswordController = TextEditingController(text: state.newPasswordInput.value);
    _confirmPasswordController = TextEditingController(text: state.confirmPasswordInput.value);
    _newPasswordFocusNode = FocusNode();
    _confirmPasswordFocusNode = FocusNode();
  }

  @override
  void dispose() {
    _newPasswordController.dispose();
    _confirmPasswordController.dispose();
    _newPasswordFocusNode.dispose();
    _confirmPasswordFocusNode.dispose();
    super.dispose();
  }

  void _onSubmit() {
    FocusScope.of(context).unfocus();
    context.read<GuardChangePasswordCubit>().onSubmit();
  }

  @override
  Widget build(BuildContext context) {
    final localizations = context.localizations;

    return AutofillGroup(
      child: Column(
        spacing: Spacing.xLarge,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Column(
            spacing: Spacing.normal,
            children: [
              InputFieldDecoration(
                labelText: localizations.newPasswordFieldLabel,
                child: BlocSelector<GuardChangePasswordCubit, GuardChangePasswordState, PasswordInput>(
                  selector: (state) => state.newPasswordInput,
                  builder: (context, newPasswordInput) {
                    return PasswordTextField(
                      controller: _newPasswordController,
                      focusNode: _newPasswordFocusNode,
                      textInputAction: TextInputAction.next,
                      autofillHints: const {AutofillHints.newPassword},
                      onChanged: (value) => context.read<GuardChangePasswordCubit>().onNewPasswordChanged(value),
                      onEditingComplete: () => _confirmPasswordFocusNode.requestFocus(),
                      onFieldSubmitted: (value) => _confirmPasswordFocusNode.requestFocus(),
                      hintText: localizations.newPasswordFieldHint,
                      maxLength: 20,
                      errorText: newPasswordInput.displayError?.getErrorMessage(context),
                    );
                  },
                ),
              ),
              InputFieldDecoration(
                labelText: localizations.confirmPasswordFieldLabel,
                child: BlocSelector<GuardChangePasswordCubit, GuardChangePasswordState, ConfirmPasswordInput>(
                  selector: (state) => state.confirmPasswordInput,
                  builder: (context, confirmPasswordInput) {
                    final newPasswordValue = context.select<GuardChangePasswordCubit, String>(
                      (value) => value.state.newPasswordInput.value,
                    );

                    return PasswordTextField(
                      controller: _confirmPasswordController,
                      focusNode: _confirmPasswordFocusNode,
                      textInputAction: TextInputAction.done,
                      autofillHints: const {AutofillHints.newPassword},
                      onChanged: (value) => context.read<GuardChangePasswordCubit>().onConfirmPasswordChanged(value),
                      onFieldSubmitted: (_) => _onSubmit(),
                      hintText: localizations.confirmPasswordFieldHint,
                      maxLength: 20,
                      errorText:
                          confirmPasswordInput.displayError?.getErrorMessage(context) ??
                          (!confirmPasswordInput.isPure
                              ? confirmPasswordInput.compare(newPasswordValue)?.getErrorMessage(context)
                              : null),
                    );
                  },
                ),
              ),
            ],
          ),
          BlocSelector<GuardChangePasswordCubit, GuardChangePasswordState, bool>(
            selector: (state) => state.canSubmit,
            builder: (context, canSubmit) {
              return ElevatedButton(
                style: ElevatedButtonPrimaryStyle(context),
                onPressed: !canSubmit ? null : _onSubmit,
                child: Text(
                  localizations.continueButtonLabel,
                  style: TextStyle(color: context.colorScheme.onPrimary),
                ),
              );
            },
          ),
        ],
      ),
    );
  }
}
