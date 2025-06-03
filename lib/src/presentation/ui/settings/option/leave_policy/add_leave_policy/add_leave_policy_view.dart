import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/services/network/request/leave_policy_request.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/alert_message.dart';
import 'package:security_saas/src/presentation/components/appbar.dart';
import 'package:security_saas/src/presentation/components/bottom_button_view.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/settings/option/leave_policy/add_leave_policy/logic/add_leave_policy_cubit.dart';
import 'package:security_saas/src/presentation/ui/settings/option/leave_policy/add_leave_policy/logic/add_leave_policy_state.dart';
import 'package:security_saas/src/presentation/ui/settings/option/leave_policy/add_leave_policy/widgets/widgets.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

class AddLeavePolicyView extends StatelessWidget {
  final LeavePolicyRequest? args;

  const AddLeavePolicyView({super.key, this.args});

  void _onStatusChanged(BuildContext context, AddLeavePolicyState state) {
    if (state.status case ProgressStatusSuccess<bool>()) {
      showSuccessMessage(context: context, content: context.localizations.leavePolicyAddSuccess);
      if (context.mounted) {
        context.pop(true);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final title =
        args?.leaveType == LeavePolicy.paid.value
            ? context.localizations.paidLeavePolicy
            : args?.leaveType == LeavePolicy.unpaid.value
            ? context.localizations.unpaidLeavePolicy
            : args?.leaveType == LeavePolicy.compOff.value
            ? context.localizations.compOffPolicy
            : args?.leaveType == LeavePolicy.floater.value
            ? context.localizations.floaterLeavePolicy
            : context.localizations.leavePolicy;
    return BlocProvider(
      create:
          (context) => AddLeavePolicyCubit(
            args: args,
            companyRepository: RepositoryProvider.of(context),
            loadingHandler: LoadingDialogHandler(context: context),
          ),
      child: BlocListener<AddLeavePolicyCubit, AddLeavePolicyState>(
        listenWhen: (prev, curr) => prev.status != curr.status,
        listener: _onStatusChanged,
        child: _AddLeavePolicyView(title: title),
      ),
    );
  }
}

class _AddLeavePolicyView extends StatefulWidget {
  final String title;

  const _AddLeavePolicyView({required this.title});

  @override
  State<_AddLeavePolicyView> createState() => _AddLeavePolicyViewState();
}

class _AddLeavePolicyViewState extends State<_AddLeavePolicyView> {
  @override
  void initState() {
    final cubit = context.read<AddLeavePolicyCubit>();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      cubit.getLeavePolicy(cubit.state.args?.leaveType ?? LeavePolicy.paid.value);
    });

    // TODO: implement initState
    super.initState();
  }

  @override
  Widget build(BuildContext context) {
    final localizations = context.localizations;

    return Scaffold(
      bottomNavigationBar: BottomButtonView(
        child: BlocSelector<AddLeavePolicyCubit, AddLeavePolicyState, ({bool isValid, LeavePolicyRequest? args})>(
          selector: (state) => (isValid: state.isValid, args: state.args),
          builder: (context, value) {
            return ElevatedButton(
              style: ElevatedButtonPrimaryStyle(context),
              onPressed:
                  !value.isValid
                      ? null
                      : () async {
                        await context.read<AddLeavePolicyCubit>().addLeavePolicy(
                          value.args?.leaveType ?? LeavePolicy.paid.value,
                        );
                      },
              child: Text(localizations.continueLabel, style: TextStyle(color: context.colorScheme.onPrimary)),
            );
          },
        ),
      ),
      appBar: CustomAppBar(title: widget.title),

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
                      child: BlocBuilder<AddLeavePolicyCubit, AddLeavePolicyState>(
                        builder: (context, state) {
                          return Form(
                            child: AddLeavePolicyForm(
                              args:
                                  state.args ??
                                  LeavePolicyRequest(leaveType: state.args?.leaveType ?? LeavePolicy.paid.value),
                            ),
                          );
                        },
                      ),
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
