import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/data/model/auth_navigation_data_model.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/appbar.dart';
import 'package:security_saas/src/presentation/components/bottom_persistent_bar.dart';
import 'package:security_saas/src/presentation/components/mobile_number_field.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/edit_profile/add_mobile_email/logic/add_mobile_email_bloc.dart';
import 'package:security_saas/src/presentation/ui/profile/options/edit_profile/add_mobile_email/logic/add_mobile_email_state.dart';
import 'package:security_saas/src/utils/form_inputs/email_mobile.dart';
import 'package:security_saas/src/utils/validator.dart';

import 'logic/add_mobile_email_event.dart';

class AddMobileEmailView extends StatelessWidget {
  const AddMobileEmailView({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider(create: (context) => AddMobileEmailBloc(), child: const _AddMobileEmailView());
  }
}

class _AddMobileEmailView extends StatefulWidget {
  const _AddMobileEmailView();

  @override
  State<_AddMobileEmailView> createState() => _AddMobileEmailViewState();
}

class _AddMobileEmailViewState extends State<_AddMobileEmailView> {
  late final MobileNumberController _mobileNumberController;

  @override
  void initState() {
    super.initState();
    final state = context.read<AddMobileEmailBloc>().state;
    _mobileNumberController = MobileNumberController(text: state.emailMobileInput.value);
  }

  @override
  void dispose() {
    _mobileNumberController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;

    return Scaffold(
      bottomNavigationBar: BottomPersistenceBar(
        constraints: LayoutConstraints.compat,
        children: [
          BlocSelector<AddMobileEmailBloc, AddMobileEmailState, ({bool isValid, EmailMobileInput emailMobileInput})>(
            selector: (state) => (isValid: state.isValid, emailMobileInput: state.emailMobileInput),
            builder: (context, state) {
              return ElevatedButton(
                onPressed:
                    (!state.isValid)
                        ? null
                        : () {
                          context.push(
                            '${context.currentPath}/verify-otp',
                            extra: AuthNavigationDataModel(
                              resetByMobile: isOnlyDigit(state.emailMobileInput.value),
                              emailMobileInput:
                                  isOnlyDigit(state.emailMobileInput.value)
                                      ? '+${state.emailMobileInput.phoneDetail?.code} ${state.emailMobileInput.value}'
                                      : state.emailMobileInput.value,
                            ),
                          );
                        },
                style: ElevatedButtonPrimaryStyle(context),
                child: Text(l10n.verify, style: TextStyle(color: context.colorScheme.onPrimary)),
              );
            },
          ),
        ],
      ),
      appBar: CustomAppBar(title: l10n.addMobileNumber),
      body: SingleChildScrollView(
        padding: PaddingValue.large,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              l10n.pleaseEnterYourMobileNumberYouWillReceiveA6digit,
              style: context.textTheme.bodyMedium?.copyWith(color: AppColors.greyColor),
            ),
            const Gap(Spacing.xxxLarge),
            BlocSelector<AddMobileEmailBloc, AddMobileEmailState, EmailMobileInput>(
              selector: (state) => state.emailMobileInput,
              builder:
                  (context, emailAddressInput) => MobileNumberField(
                    isMobileField: true,
                    onChanged:
                        (value) => context.read<AddMobileEmailBloc>().add(
                          OnValidate(value, _mobileNumberController.country.phoneDetail),
                        ),
                    hintText: l10n.pleaseEnterMobileNumber,
                    errorText: emailAddressInput.displayError?.getErrorMessage(context),
                    isoCode: _mobileNumberController.country.isoCode,
                    keyboardType: TextInputType.number,
                    controller: _mobileNumberController,
                    label: l10n.mobileNumber,
                    inputFormatter: [FilteringTextInputFormatter.digitsOnly],
                  ),
            ),
          ],
        ),
      ),
    );
  }
}
