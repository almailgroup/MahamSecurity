import 'package:equatable/equatable.dart';

class LanguageState extends Equatable {
  const LanguageState({required this.selectedLanguage});

  final String selectedLanguage;

  @override
  List<Object?> get props => [selectedLanguage];

  LanguageState copyWith({String? selectedLanguage}) {
    return LanguageState(selectedLanguage: selectedLanguage ?? this.selectedLanguage);
  }
}
