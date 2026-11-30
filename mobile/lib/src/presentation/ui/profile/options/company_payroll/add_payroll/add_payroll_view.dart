import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/repository/site_supervisor_repository.dart';
import 'package:security_saas/src/data/services/network/response/payroll_response_data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/alert_message.dart';
import 'package:security_saas/src/presentation/components/appbar.dart';
import 'package:security_saas/src/presentation/components/bottom_button_view.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/add_payroll/logic/add_payroll_cubit.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/add_payroll/logic/add_payroll_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/add_payroll/widgets/widgets.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

class AddPayrollView extends StatelessWidget {
  final PayrollResponseData? args;

  const AddPayrollView({super.key, this.args});

  void _onStatusChanged(BuildContext context, AddPayrollState state) {
    if (state.status case ProgressStatusSuccess<bool>()) {
      if (args?.moduleType == FormActionType.add.value) {
        showSuccessMessage(context: context, content: context.localizations.payrollCreatedSuccessfully);
      } else {
        showSuccessMessage(context: context, content: context.localizations.payrollUpdatedSuccessfully);
      }
      if (context.mounted) {
        context.pop(true);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (context) => AddPayrollCubit(
        args: args,
        guardRepository: RepositoryProvider.of(context),
        siteSupervisorRepository: RepositoryProvider.of<SiteSupervisorRepository>(context),
        userRepository: RepositoryProvider.of(context),
        loadingHandler: LoadingDialogHandler(context: context),
      ),
      child: BlocListener<AddPayrollCubit, AddPayrollState>(
        listenWhen: (prev, curr) => prev.status != curr.status,
        listener: _onStatusChanged,
        child: const _AddPayrollView(),
      ),
    );
  }
}

class _AddPayrollView extends StatefulWidget {
  const _AddPayrollView();

  @override
  State<_AddPayrollView> createState() => _AddPayrollViewState();
}

class _AddPayrollViewState extends State<_AddPayrollView> {
  @override
  void initState() {
    final cubit = context.read<AddPayrollCubit>();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      cubit.getGuardList();
    });
    super.initState();
  }

  @override
  Widget build(BuildContext context) {
    final localizations = context.localizations;
    final state = context.read<AddPayrollCubit>().state;

    return Scaffold(
      bottomNavigationBar: BottomButtonView(
        child: BlocSelector<AddPayrollCubit, AddPayrollState, bool>(
          selector: (state) => state.isValid,
          builder: (context, isValid) {
            return ElevatedButton(
              style: ElevatedButtonPrimaryStyle(context),
              onPressed: !isValid
                  ? null
                  : () async {
                      if (state.args?.moduleType == FormActionType.add.value) {
                        await context.read<AddPayrollCubit>().addPayroll();
                      } else {
                        await context.read<AddPayrollCubit>().updateTask();
                      }
                    },
              child: Text(
                state.args?.moduleType == FormActionType.add.value ? localizations.create : localizations.update,
                style: TextStyle(color: context.colorScheme.onPrimary),
              ),
            );
          },
        ),
      ),
      appBar: CustomAppBar(
        title: state.args?.moduleType == FormActionType.add.value
            ? localizations.addPayroll
            : localizations.editPayroll,
      ),

      body: CustomScrollView(
        slivers: [
          SliverSafeArea(
            minimum: const EdgeInsets.all(Spacing.large),
            sliver: SliverToBoxAdapter(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Center(
                    child: ConstrainedBox(
                      constraints: LayoutConstraints.forms,
                      child: Form(child: AddPayrollForm(args: state.args ?? const PayrollResponseData())),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}
