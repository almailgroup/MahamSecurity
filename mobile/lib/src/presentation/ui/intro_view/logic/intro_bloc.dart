import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/core/base/base_bloc.dart';
import 'package:security_saas/src/localization/generated/l10n.dart';
import 'package:security_saas/src/presentation/logic/localization/localization_bloc.dart';
import 'package:security_saas/src/presentation/resources/assets.dart';
import 'package:security_saas/src/utils/subscription_mixin.dart';
import 'intro_event.dart';
import 'intro_state.dart';

base class IntroBloc extends BaseBloc<IntroEvent, IntroState> with StreamSubscriptionMixin {
  IntroBloc(super.initialState) {
    on<SetIntroList>(_onSetIntroList);
    on<PageChanged>(_onPageChanged);
    on<SkippedPressed>(_onSkippedPressed);
    on<LanguageChanged>(_onLanguageChanged);
  }

  static LocalizationBloc of(BuildContext context, [bool listen = false]) {
    return BlocProvider.of<LocalizationBloc>(context, listen: listen);
  }

  Future<void> _onSetIntroList(SetIntroList event, Emitter<IntroState> emit) async {
    final ctx = event.context;
    final l10n = AppLocalizations.of(ctx);
    await Future.delayed(const Duration(milliseconds: 100), () {}).whenComplete(() {
      final list = [
        IntroModel(
          title: l10n.yourSmartSecurityCompanion,
          subtitle: l10n.stayConnectedOrganizedAndInControlWithPowerfulToolsDesigned,
          bgImage: AppImages.intro1,
        ),
        IntroModel(
          title: l10n.trackManageYourDuty,
          subtitle: l10n.clockInAndOutWithPrecisionManageYourDailyShifts,
          bgImage: AppImages.intro2,
        ),
        IntroModel(
          title: l10n.secureEveryEntry,
          subtitle: l10n.logAndMonitorVisitorCheckinsDigitallyKeepDetailedRecordsWith,
          bgImage: AppImages.intro3,
        ),
      ];
      emit(state.copyWith(introList: list));
    });
  }

  FutureOr<void> _onPageChanged(PageChanged event, Emitter<IntroState> emit) {
    emit(state.copyWith(pageChange: event.index));
  }

  FutureOr<void> _onSkippedPressed(SkippedPressed event, Emitter<IntroState> emit) {
    emit(state.copyWith(isSkipped: true));
  }

  FutureOr<void> _onLanguageChanged(LanguageChanged event, Emitter<IntroState> emit) {
    emit(state.copyWith(languageName: event.language));
  }
}
