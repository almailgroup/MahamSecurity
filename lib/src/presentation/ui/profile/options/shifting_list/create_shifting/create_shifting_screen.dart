import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/alert_message.dart';
import 'package:security_saas/src/presentation/components/appbar.dart';
import 'package:security_saas/src/presentation/components/bottom_button_view.dart';
import 'package:security_saas/src/presentation/presentation.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';
import 'package:security_saas/src/utils/log.dart';
import 'logic/create_shifting_bloc.dart';
import 'logic/create_shifting_event.dart';
import 'logic/create_shifting_state.dart';

enum TimeType { from, to }

enum CreateShiftingType { create, edit }

enum ShiftingDropdownType { duty, site }

class CreateShiftingArgs {
  final String? selectShiftingType;
  final String? siteId;
  final String? fromTime;
  final String? toTime;
  final String? createShiftingType;
  final String? shiftingId;

  const CreateShiftingArgs({
    this.selectShiftingType,
    this.fromTime,
    this.toTime,
    this.createShiftingType,
    this.siteId,
    this.shiftingId,
  });

  Map<String, dynamic> toMap() {
    return {
      'selectShiftingType': selectShiftingType,
      'shiftingId': shiftingId,
      'fromTime': fromTime,
      'toTime': toTime,
      'siteId': siteId,
      'createShiftingType': createShiftingType,
    };
  }

  factory CreateShiftingArgs.fromMap(Map<String, dynamic> map) {
    return CreateShiftingArgs(
      selectShiftingType: map['selectShiftingType'] as String?,
      fromTime: map['fromTime'] as String?,
      toTime: map['toTime'] as String?,
      siteId: map['siteId'] as String?,
      shiftingId: map['shiftingId'] as String?,
      createShiftingType: map['createShiftingType'] as String?,
    );
  }
}

class CreateShiftingScreen extends StatelessWidget {
  final CreateShiftingArgs? args;

  const CreateShiftingScreen({super.key, this.args});

  void _onStatusChanged(BuildContext context, CreateShiftingState state) {
    if (state.status case ProgressStatusSuccess<bool>()) {
      showSuccessMessage(
        context: context,
        content: state.createShiftingType == CreateShiftingType.create
            ? AppLocalizations.of(context).shiftingCreatedSuccessfully
            : AppLocalizations.of(context).shiftingUpdateSuccessfully,
      );
      if (context.mounted) context.pop(true);
    }
  }

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (context) {
        return CreateShiftingBloc(
            args: args,
            companyRepository: RepositoryProvider.of(context),
            shiftingRepository: RepositoryProvider.of(context),
            loadingHandler: LoadingDialogHandler(context: context),
          )
          ..add(GetSitesList(siteId: args?.siteId))
          ..add(
            SetCreateShiftingList(
              shiftName: ShiftingTypeEnum.values
                  .firstWhereOrNull((element) => element.title.toLowerCase() == args?.selectShiftingType)
                  ?.getLocalizedValue(),
            ),
          );
      },
      child: BlocListener<CreateShiftingBloc, CreateShiftingState>(
        listenWhen: (prev, curr) => prev.status != curr.status,
        listener: _onStatusChanged,
        child: const _CreateShiftingScreen(),
      ),
    );
  }
}

class _CreateShiftingScreen extends StatelessWidget {
  const _CreateShiftingScreen();

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final state = context.read<CreateShiftingBloc>().state;

    return Scaffold(
      appBar: CustomAppBar(
        title: state.createShiftingType == CreateShiftingType.create ? l10n.addShifting : l10n.editShifting,
      ),
      bottomNavigationBar: BlocBuilder<CreateShiftingBloc, CreateShiftingState>(
        builder: (context, state) {
          bool isValid =
              state.selectShiftingType != null &&
              state.selectSite != null &&
              !state.fromTime.isNullOrEmpty &&
              !state.toTime.isNullOrEmpty;
          return BottomButtonView(
            child: ElevatedButton(
              style: ElevatedButtonPrimaryStyle(context),
              onPressed: !isValid
                  ? null
                  : () {
                      if (state.createShiftingType == CreateShiftingType.create) {
                        context.read<CreateShiftingBloc>().add(CreateShift(type: CreateShiftingType.create));
                      } else {
                        context.read<CreateShiftingBloc>().add(CreateShift(type: CreateShiftingType.edit));
                      }
                    },
              child: Text(
                state.createShiftingType == CreateShiftingType.create ? l10n.create : l10n.update,
                style: TextStyle(color: context.colorScheme.onPrimary),
              ),
            ),
          );
        },
      ),
      body: BlocBuilder<CreateShiftingBloc, CreateShiftingState>(
        builder: (context, state) {
          return CreateShiftingForm(toTime: state.toTime, fromTime: state.fromTime);
        },
      ),
    );
  }
}
