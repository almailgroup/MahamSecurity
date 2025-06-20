typedef ErrorCallback = void Function(Object error, [StackTrace? stackTrace]);

abstract mixin class ErrorHandlerCallback {
  const ErrorHandlerCallback();

  const factory ErrorHandlerCallback.fromCallback({required ErrorCallback handleError}) = _ErrorHandler;

  void handleError(Object error, [StackTrace? stackTrace]);
}

class _ErrorHandler extends ErrorHandlerCallback {
  const _ErrorHandler({required ErrorCallback handleError}) : _handleErrorCallback = handleError;

  final ErrorCallback _handleErrorCallback;

  @override
  void handleError(Object error, [StackTrace? stackTrace]) {
    _handleErrorCallback.call(error, stackTrace);
  }
}
