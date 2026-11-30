import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/core/base/exceptions.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/data.dart' hide RequestProcessingException;
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/alert_message.dart';
import 'package:security_saas/src/presentation/components/appbar.dart';
import 'package:security_saas/src/presentation/components/bottom_button_view.dart';
import 'package:security_saas/src/presentation/components/loading_indicator.dart';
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
    } else if (state.status case ProgressStatusFailed(:final error)) {
      showErrorMessage(context: context, content: _errorMessage(error, context.localizations));
    }
  }

  String _errorMessage(Object? error, AppLocalizations l10n) {
    if (error is InvalidResponseException) {
      final validationErrors = error.errors;
      if (validationErrors != null && validationErrors.isNotEmpty) {
        return validationErrors.values.map((value) => value.toString()).join('\n');
      }

      final message = error.message?.trim();
      if (message != null && message.isNotEmpty) {
        return message;
      }
    }

    if (error is RequestProcessingException) {
      return error.message;
    }

    return l10n.unknownErrorDescription;
  }

  @override
  Widget build(BuildContext context) {
    final timezone = RepositoryProvider.of<CommonRepository>(context).getCompanyTimeZone();
    return BlocProvider(
      create: (context) => VisitorEntryCubit(
        timezone: timezone,
        args: data,
        loadingHandler: LoadingDialogHandler(context: context),
        guardRepository: RepositoryProvider.of(context),
        amazonRepository: RepositoryProvider.of(context),
      ),
      child: BlocListener<VisitorEntryCubit, VisitorEntryState>(
        listenWhen: (prev, curr) => prev.status != curr.status,
        listener: _onStatusChanged,
        child: const _VisitorEntryView(),
      ),
    );
  }
}

class _VisitorEntryView extends StatefulWidget {
  const _VisitorEntryView();

  @override
  State<_VisitorEntryView> createState() => _VisitorEntryViewState();
}

class _VisitorEntryViewState extends State<_VisitorEntryView> {
  @override
  void initState() {
    super.initState();
    // In edit mode, fetch the full populated visitor data (incl. document &
    // vehicle images) which may not have been included in the list response.
    final cubit = context.read<VisitorEntryCubit>();
    if (cubit.args?.moduleType == VisitorType.edit.value) {
      cubit.loadPopulatedVisitor();
    }
  }

  @override
  Widget build(BuildContext context) {
    final state = context.read<VisitorEntryCubit>().state;
    final localizations = context.localizations;

    return Scaffold(
      bottomNavigationBar: BottomButtonView(
        child: BlocBuilder<VisitorEntryCubit, VisitorEntryState>(
          builder: (context, blocState) {
            final isProcessing = blocState.status is ProgressStatusProcessing;
            return ElevatedButton(
              style: ElevatedButtonPrimaryStyle(context),
              onPressed:
                  !isProcessing &&
                  blocState.isValid &&
                      (blocState.checkOutDate.value.replaceAll('-', '').isNotEmpty ==
                          blocState.checkOutTime.value.replaceAll('-', '').isNotEmpty)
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
              child: isProcessing
                  ? SizedBox(
                      height: 20,
                      width: 20,
                      child: LoadingIndicator(
                        size: 20,
                        color: context.colorScheme.onPrimary,
                      ),
                    )
                  : Text(
                      blocState.args?.moduleType == VisitorType.add.value ? localizations.create : localizations.update,
                      style: TextStyle(color: context.colorScheme.onPrimary),
                    ),
            );
          },
        ),
      ),
      appBar: CustomAppBar(
        title: state.args?.moduleType == VisitorType.add.value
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
