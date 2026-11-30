import 'package:equatable/equatable.dart';

class LocalizationState extends Equatable {
  const LocalizationState({required this.selectedLanguage});

  final Language selectedLanguage;

  @override
  List<Object?> get props => [selectedLanguage];

  LocalizationState copyWith({Language? selectedLanguage}) {
    return LocalizationState(selectedLanguage: selectedLanguage ?? this.selectedLanguage);
  }
}

enum Language {
  english(name: 'English', nativeName: 'English', languageCode: 'en'),
  arabic(name: 'Arabic', nativeName: 'العربية', languageCode: 'ar'),
  hindi(name: 'Hindi', nativeName: 'हिन्दी', languageCode: 'hi'),
  urdu(name: 'Urdu', nativeName: 'اردو', languageCode: 'ur');

  const Language({required this.name, required this.nativeName, required this.languageCode});

  final String name;
  final String nativeName;
  final String languageCode;
}
