import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/model/visitor_model.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/appbar.dart';
import 'package:security_saas/src/presentation/components/bottom_button_view.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/visitor/visitor_entry/logic/visitor_entry_cubit.dart';
import 'package:security_saas/src/presentation/ui/profile/options/visitor/visitor_entry/logic/visitor_entry_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/visitor/visitor_entry/widgets/visitor_entry_form.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

class VisitorEntryScreen extends StatelessWidget {
  const VisitorEntryScreen({super.key});

  void _onStatusChanged(BuildContext context, VisitorEntryState state) {
    if (state.status case ProgressStatusSuccess<VisitorData>()) {
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(context.localizations.visitorEntrySuccess)));
      context.pop();
    }
  }

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create:
          (context) => VisitorEntryCubit(
            // visitorRepository: RepositoryProvider.of(context),
            loadingHandler: LoadingDialogHandler(context: context),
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
    final localizations = context.localizations;
    Future<void> onSave() async {
      FocusScope.of(context).unfocus();
      // await context.read<VisitorEntryCubit>().submitEntry(DateTime.now());
      ///pass date time when submitting with API
      await context.read<VisitorEntryCubit>().submitEntry();
      if (context.mounted) {
        Navigator.of(context).pop(); // or show success message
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
              child: Text(localizations.continueLabel, style: TextStyle(color: context.colorScheme.onPrimary)),
            );
          },
        ),
      ),
      appBar: CustomAppBar(
        title: localizations.visitorEntryTitle,
        showLeading: true,
        color: context.colorScheme.surface,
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
