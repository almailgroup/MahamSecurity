import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/alert_message.dart';
import 'package:security_saas/src/presentation/components/appbar.dart';
import 'package:security_saas/src/presentation/components/bottom_button_view.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/visitor/security/visitor_entry/logic/visitor_entry_cubit.dart';
import 'package:security_saas/src/presentation/ui/profile/options/visitor/security/visitor_entry/logic/visitor_entry_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/visitor/security/visitor_entry/widgets/visitor_entry_form.dart';
import 'package:security_saas/src/presentation/ui/profile/options/visitor/visitor_log_view.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

class VisitorEntryScreen extends StatelessWidget {
  final AddVisitorArgs? data;

  const VisitorEntryScreen({super.key, this.data});

  void _onStatusChanged(BuildContext context, VisitorEntryState state) {
    if (state.status case ProgressStatusSuccess<bool>()) {
      if (state.args?.moduleType == VisitorType.add.value) {
        showSuccessMessage(context: context, content: context.localizations.visitorEntrySuccess);
      } else {
        showSuccessMessage(context: context, content: context.localizations.visitorUpdatedSuccessfully);
      }
      context.pop(true);
    }
  }

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create:
          (context) => VisitorEntryCubit(
            args: data,
            loadingHandler: LoadingDialogHandler(context: context),
            guardRepository: RepositoryProvider.of(context),
          ),
      child: BlocListener<VisitorEntryCubit, VisitorEntryState>(
        listenWhen: (prev, curr) => prev.status != curr.status,
        listener: _onStatusChanged,
        child: const _VisitorEntryView(),
      ),
    );
  }
}

class _VisitorEntryView extends StatelessWidget {
  const _VisitorEntryView();

  @override
  Widget build(BuildContext context) {
    final state = context.read<VisitorEntryCubit>().state;
    final localizations = context.localizations;

    return Scaffold(
      bottomNavigationBar: BottomButtonView(
        child: BlocBuilder<VisitorEntryCubit, VisitorEntryState>(
          builder: (context, blocState) {
            return ElevatedButton(
              style: ElevatedButtonPrimaryStyle(context),
              onPressed:
                  blocState.isValid &&
                          (blocState.checkOutDate.value.replaceAll('-', '').isNotEmpty ==
                              blocState.checkOutTime.value.replaceAll('-', '').isNotEmpty)
                      /*  ((!blocState.checkOutDate.value.replaceAll('-', '').isNullOrEmpty &&
                                  !blocState.checkOutTime.value.replaceAll('-', '').isNullOrEmpty) ||
                              (blocState.checkOutDate.value.replaceAll('-', '').isNullOrEmpty &&
                                  blocState.checkOutTime.value.replaceAll('-', '').isNullOrEmpty))*/
                      ? () async {
                        FocusScope.of(context).unfocus();

                        ///pass date time when submitting with API
                        if (blocState.args?.moduleType == VisitorType.add.value) {
                          await context.read<VisitorEntryCubit>().onCreateSite();
                        } else {
                          await context.read<VisitorEntryCubit>().onUpdateVisitor();
                        }
                      }
                      : null,
              child: Text(
                blocState.args?.moduleType == VisitorType.add.value ? localizations.create : localizations.update,
                style: TextStyle(color: context.colorScheme.onPrimary),
              ),
            );
          },
        ),
      ),
      appBar: CustomAppBar(
        title:
            state.args?.moduleType == VisitorType.add.value
                ? localizations.addVisitorEntry
                : localizations.updateVisitorEntry,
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
                      child: const Form(child: VisitorEntryForm()),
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
