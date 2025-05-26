import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/model/guard_model.dart';
import 'package:security_saas/src/data/model/guard_response_data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/appbar.dart';
import 'package:security_saas/src/presentation/components/bottom_button_view.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/add_guard/guard_entry/logic/guard_entry_cubit.dart';
import 'package:security_saas/src/presentation/ui/profile/options/add_guard/guard_entry/logic/guard_entry_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/add_guard/guard_entry/widgets/guard_entry_form.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';
import 'package:security_saas/src/utils/log.dart';

class GuardEntryScreen extends StatelessWidget {
  final GuardResponseData? args;

  const GuardEntryScreen({super.key, this.args});

  void _onStatusChanged(BuildContext context, GuardEntryState state) {
    if (state.status case ProgressStatusSuccess<GuardData>()) {
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(context.localizations.visitorEntrySuccess)));
      context.pop();
    }
  }

  @override
  Widget build(BuildContext context) {
    Log.debug('Arguments ${args?.name}');

    return BlocProvider(
      create:
          (context) => GuardEntryCubit(
            args: args,
            userRepository: RepositoryProvider.of(context),
            guardRepository: RepositoryProvider.of(context),
            loadingHandler: LoadingDialogHandler(context: context),
          ),
      child: BlocListener<GuardEntryCubit, GuardEntryState>(
        listenWhen: (prev, curr) => prev.status != curr.status,
        listener: _onStatusChanged,
        child: const _GuardEntryView(),
      ),
    );
  }
}

class _GuardEntryView extends StatefulWidget {
  const _GuardEntryView();

  @override
  State<_GuardEntryView> createState() => _GuardEntryViewState();
}

class _GuardEntryViewState extends State<_GuardEntryView> {
  @override
  void initState() {
    // TODO: implement initState
    WidgetsBinding.instance.addPostFrameCallback((_) {
      context.read<GuardEntryCubit>().getGuardTypeData();
    });

    super.initState();
  }

  @override
  Widget build(BuildContext context) {
    final localizations = context.localizations;
    Future<void> onSave() async {
      FocusScope.of(context).unfocus();
      // await context.read<GuardEntryCubit>().submitEntry(DateTime.now());
      ///pass date time when submitting with API
      await context.read<GuardEntryCubit>().submitEntry();
      // if (context.mounted) {
      //   Navigator.of(context).pop(); // or show success message
      // }
    }

    return Scaffold(
      bottomNavigationBar: BottomButtonView(
        child: BlocSelector<GuardEntryCubit, GuardEntryState, bool>(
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
      appBar: CustomAppBar(title: localizations.guardEntryTitle),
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
                      child: BlocBuilder<GuardEntryCubit, GuardEntryState>(
                        builder: (context, state) {
                          return Form(child: GuardEntryForm(args: state.args ?? GuardResponseData()));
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
