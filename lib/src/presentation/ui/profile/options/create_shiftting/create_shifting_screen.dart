import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/appbar.dart';
import 'package:security_saas/src/presentation/components/bottom_button_view.dart';
import 'package:security_saas/src/presentation/presentation.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';

import 'logic/create_shifting_bloc.dart';
import 'logic/create_shifting_event.dart';
import 'logic/create_shifting_state.dart';

enum TimeType { from, to }

enum CreateShiftingType { create, edit }

enum ShiftingDropdownType { duty, site }

enum ShiftingTypeEnum {
  morning('Morning'),
  afternoon('Afternoon'),
  evening('Evening'),
  night('Night');

  final String title;

  const ShiftingTypeEnum(this.title);
}

class CreateShiftingArgs {
  final String? selectShiftingType;
  final String? fromTime;
  final String? toTime;
  final String? createShiftingType;

  const CreateShiftingArgs({this.selectShiftingType, this.fromTime, this.toTime, this.createShiftingType});

  Map<String, dynamic> toMap() {
    return {
      'selectShiftingType': selectShiftingType,
      'fromTime': fromTime,
      'toTime': toTime,
      'createShiftingType': createShiftingType,
    };
  }

  factory CreateShiftingArgs.fromMap(Map<String, dynamic> map) {
    return CreateShiftingArgs(
      selectShiftingType: map['selectShiftingType'] as String?,
      fromTime: map['fromTime'] as String?,
      toTime: map['toTime'] as String?,
      createShiftingType: map['createShiftingType'] as String?,
    );
  }
}

class CreateShiftingScreen extends StatelessWidget {
  final CreateShiftingArgs? args;

  const CreateShiftingScreen({super.key, this.args});

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create:
          (context) =>
              CreateShiftingBloc(args: args, companyRepository: RepositoryProvider.of(context))
                ..add(GetSitesList())
                ..add(SetCreateShiftingList()),
      child: const _CreateShiftingScreen(),
    );
  }
}

class _CreateShiftingScreen extends StatelessWidget {
  const _CreateShiftingScreen();

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    return Scaffold(
      appBar: CustomAppBar(title: l10n.createShifting),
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
              onPressed:
                  !isValid
                      ? null
                      : () {
                        if (state.createShiftingType == CreateShiftingType.create) {
                          // context.read<AddSiteCubit>().onCreateSite();
                        } else {
                          // context.read<AddSiteCubit>().onUpdateSite();
                        }
                      },
              child: Text(state.createShiftingType == CreateShiftingType.create ? 'Create Shifting' : 'Edit Shifting'),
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
