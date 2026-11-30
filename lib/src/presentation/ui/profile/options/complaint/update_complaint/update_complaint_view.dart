import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/services/network/response/complaint_response_data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/complaint/update_complaint/logic/update_complaint_cubit.dart';
import 'package:security_saas/src/presentation/ui/profile/options/complaint/update_complaint/logic/update_complaint_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/complaint/update_complaint/widgets/widgets.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

class UpdateComplaintView extends StatelessWidget {
  final ComplaintResponseData? args;

  const UpdateComplaintView({super.key, this.args});

  void _onStatusChanged(BuildContext context, UpdateComplaintState state) {
    if (state.status case ProgressStatusSuccess<bool>()) {
      context.pop();
    }
  }

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (context) => UpdateComplaintCubit(
        args: args,
        amazonRepository: RepositoryProvider.of(context),
        taskRepository: RepositoryProvider.of(context),
        loadingHandler: LoadingDialogHandler(context: context),
      ),
      child: BlocListener<UpdateComplaintCubit, UpdateComplaintState>(
        listenWhen: (prev, curr) => prev.status != curr.status,
        listener: _onStatusChanged,
        child: const _UpdateComplaintView(),
      ),
    );
  }
}

class _UpdateComplaintView extends StatefulWidget {
  const _UpdateComplaintView();

  @override
  State<_UpdateComplaintView> createState() => _UpdateComplaintViewState();
}

class _UpdateComplaintViewState extends State<_UpdateComplaintView> {
  @override
  void initState() {
    super.initState();
  }

  @override
  Widget build(BuildContext context) {
    final localizations = context.localizations;
    final state = context.read<UpdateComplaintCubit>().state;

    return PermissionGuard(
      permissionKey: RolePermissionEnum.complaintReply.key,
      title: localizations.replyComplaint,
      child: Scaffold(
        bottomNavigationBar: BottomButtonView(
          child: BlocSelector<UpdateComplaintCubit, UpdateComplaintState, bool>(
            selector: (state) => state.isValid,
            builder: (context, isValid) {
              return ElevatedButton(
                style: ElevatedButtonPrimaryStyle(context),
                onPressed: !isValid
                    ? null
                    : () async {
                        await context.read<UpdateComplaintCubit>().updateComplaint(() {
                          showSuccessMessage(
                            context: context,
                            content: AppLocalizations.of(context).complaintUpdatedSuccessfully,
                          );
                          context.pop(true);
                        });
                      },
                child: Text(localizations.update, style: TextStyle(color: context.colorScheme.onPrimary)),
              );
            },
          ),
        ),
        appBar: CustomAppBar(title: localizations.replyComplaint),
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
                        child: Form(child: UpdateComplaintForm(args: state.args ?? const ComplaintResponseData())),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
