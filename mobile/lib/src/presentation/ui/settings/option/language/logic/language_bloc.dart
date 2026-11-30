import 'dart:async';

import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/core/base/base_bloc.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/presentation/ui/settings/option/language/logic/language_event.dart';
import 'package:security_saas/src/presentation/ui/settings/option/language/logic/language_state.dart';

base class LanguageBloc extends BaseBloc<LanguageEvent, LanguageState> {
  LanguageBloc({required CommonRepository commonRepository, required UserRepository userRepository})
    : _commonRepository = commonRepository,
      _userRepository = userRepository,
      super(LanguageState(selectedLanguage: commonRepository.getLanguageCode() ?? 'en')) {
    on<LanguageSelected>(_onLanguageChanged);
  }

  final CommonRepository _commonRepository;
  final UserRepository _userRepository;

  FutureOr<void> _onLanguageChanged(LanguageSelected event, Emitter<LanguageState> emit) async {
    _commonRepository.updateLanguageCode(event.languageCode);
    emit(state.copyWith(selectedLanguage: event.languageCode));
    await processRequest(() => _userRepository.updateProfile(language: event.languageCode));
  }
}
