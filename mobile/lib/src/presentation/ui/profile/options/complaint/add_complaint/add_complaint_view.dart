import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/services/network/response/complaint_response_data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/alert_message.dart';
import 'package:security_saas/src/presentation/components/appbar.dart';
import 'package:security_saas/src/presentation/components/bottom_button_view.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/complaint/add_complaint/logic/add_complaint_cubit.dart';
import 'package:security_saas/src/presentation/ui/profile/options/complaint/add_complaint/logic/add_complaint_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/complaint/add_complaint/widgets/widgets.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

class AddComplaintView extends StatelessWidget {
  const AddComplaintView({super.key, this.args});

  final ComplaintResponseData? args;

  void _onStatusChanged(BuildContext context, AddComplaintState state) {
    if (state.status case ProgressStatusSuccess<bool>()) {
      showSuccessMessage(
        context: context,
        content: args == null
            ? context.localizations.complaintAdded
            : context.localizations.complaintUpdatedSuccessfully,
      );
      context.pop(true);
    }
  }

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (context) => AddComplaintCubit(
        args: args,
        amazonRepository: RepositoryProvider.of(context),
        taskRepository: RepositoryProvider.of(context),
        loadingHandler: LoadingDialogHandler(context: context),
      ),
      child: BlocListener<AddComplaintCubit, AddComplaintState>(
        listenWhen: (prev, curr) => prev.status != curr.status,
        listener: _onStatusChanged,
        child: const _AddComplaintView(),
      ),
    );
  }
}

class _AddComplaintView extends StatelessWidget {
  const _AddComplaintView();

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final state = context.read<AddComplaintCubit>().state;
    final isEdit = state.args != null;
    return Scaffold(
      appBar: CustomAppBar(title: isEdit ? l10n.updateComplaint : l10n.complaints),
      bottomNavigationBar: BottomButtonView(
        child: BlocSelector<AddComplaintCubit, AddComplaintState, bool>(
          selector: (state) => state.isValid,
          builder: (context, isValid) {
            return BlocSelector<AddComplaintCubit, AddComplaintState, bool>(
              selector: (state) =>
              state.isDocumentsProcessing || state.status is ProgressStatusProcessing,
              builder: (context, isBusy) {
                return ElevatedButton(
                  style: ElevatedButtonPrimaryStyle(context),
                  onPressed: !isValid || isBusy
                      ? null
                      : () {
                    context.hideKeyboard();
                    isEdit
                        ? context.read<AddComplaintCubit>().updateComplaint()
                        : context.read<AddComplaintCubit>().addComplaint();
                  },
                  child: Text(
                    isEdit ? l10n.update : l10n.create,
                    style: TextStyle(color: context.colorScheme.onPrimary),
                  ),
                );
              },
            );
          },
        ),
      ),
      body: CustomScrollView(
        slivers: [
          SliverSafeArea(
            minimum: const EdgeInsets.all(Spacing.large),
            sliver: SliverToBoxAdapter(
              child: Center(
                child: ConstrainedBox(
                  constraints: LayoutConstraints.forms,
                  child: Form(child: AddComplaintForm(args: state.args ?? const ComplaintResponseData())),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
