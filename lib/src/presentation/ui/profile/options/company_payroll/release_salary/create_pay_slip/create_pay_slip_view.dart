import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/localization/generated/l10n.dart';
import 'package:security_saas/src/presentation/components/appbar.dart';
import 'package:security_saas/src/presentation/components/bottom_button_view.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/release_salary/create_pay_slip/widgets/widgets.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';
import 'logic/create_pay_slip_cubit.dart';
import 'logic/create_pay_slip_state.dart';

class CreatePaySlipView extends StatelessWidget {
  final CreatePaySlipArgs? args;

  const CreatePaySlipView({super.key, this.args});

  void _onStatusChanged(BuildContext context, CreatePaySlipState state) {
    if (state.status case ProgressStatusSuccess<bool>()) {
      context.pop(true);
    }
  }

  @override
  Widget build(BuildContext context) {
    return BlocProvider<CreatePaySlipCubit>(
      create:
          (context) => CreatePaySlipCubit(
            loadingHandler: LoadingDialogHandler(context: context),
            userRepository: RepositoryProvider.of(context),
            args: args,
          ),
      child: BlocListener<CreatePaySlipCubit, CreatePaySlipState>(
        listener: _onStatusChanged,
        listenWhen: (previous, current) => previous.status != current.status,
        child: const _CreatePaySlipView(),
      ),
    );
  }
}

class _CreatePaySlipView extends StatefulWidget {
  const _CreatePaySlipView();

  @override
  State<_CreatePaySlipView> createState() => _CreatePaySlipViewState();
}

class _CreatePaySlipViewState extends State<_CreatePaySlipView> {
  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar:  CustomAppBar(title: AppLocalizations.of(context).createPaySlip),
      bottomNavigationBar: BottomButtonView(
        child: BlocSelector<CreatePaySlipCubit, CreatePaySlipState, bool>(
          selector: (state) => state.isValid,
          builder: (context, isValid) {
            return ElevatedButton(
              onPressed: !isValid ? null : () => context.read<CreatePaySlipCubit>().releasePayroll(),
              style: ElevatedButtonPrimaryStyle(context),
              child: Text(
                AppLocalizations.of(context).createPaySlip,
                style: context.textTheme.labelLarge?.copyWith(color: context.colorScheme.onPrimary),
              ),
            );
          },
        ),
      ),
      body: const SingleChildScrollView(padding: PaddingValue.large, child: Form(child: CreatePaySlipForm())),
    );
  }
}
