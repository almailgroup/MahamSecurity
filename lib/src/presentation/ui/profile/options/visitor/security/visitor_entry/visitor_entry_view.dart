import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/appbar.dart';
import 'package:security_saas/src/presentation/components/bottom_button_view.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/visitor/security/visitor_entry/logic/visitor_entry_cubit.dart';
import 'package:security_saas/src/presentation/ui/profile/options/visitor/security/visitor_entry/logic/visitor_entry_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/visitor/security/visitor_entry/widgets/visitor_entry_form.dart';
import 'package:security_saas/src/presentation/ui/profile/options/visitor/visitor_log_view.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';
import 'package:security_saas/src/utils/log.dart';

class VisitorEntryScreen extends StatelessWidget {
  final AddVisitorArgs? data;

  const VisitorEntryScreen({super.key, this.data});

  void _onStatusChanged(BuildContext context, VisitorEntryState state) {
    if (state.status case ProgressStatusSuccess<bool>()) {
      if (state.args?.moduleType == VisitorType.add.value) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(context.localizations.visitorEntrySuccess)));
      } else {
        ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Visitor Updated Successfully')));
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
    Log.debug('state.args==>${state.args?.checkOut}');

    Future<void> onSave() async {
      FocusScope.of(context).unfocus();

      ///pass date time when submitting with API
      if (state.args?.moduleType == VisitorType.add.value) {
        await context.read<VisitorEntryCubit>().onCreateSite();
      } else {
        await context.read<VisitorEntryCubit>().onUpdateVisitor();
      }
    }

    return Scaffold(
      bottomNavigationBar: BottomButtonView(
        child: BlocSelector<VisitorEntryCubit, VisitorEntryState, bool>(
          selector: (state) => state.isValid,
          builder: (context, isValid) {
            return ElevatedButton(
              style: ElevatedButtonPrimaryStyle(context),
              onPressed: isValid ? onSave : null,
              child: Text(
                state.args?.moduleType == VisitorType.add.value ? localizations.create : localizations.update,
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
