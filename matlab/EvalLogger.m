classdef EvalLogger < handle
    %EVALLOGGER Counts model evaluations and records the best-so-far trace.
    properties
        n = 0;          % model evaluations (rows evaluated)
        best = -Inf;    % best T so far
        trace = zeros(0,3);  % [evaluations, bestT, seconds]
        t0
    end
    methods
        function obj = EvalLogger()
            obj.t0 = tic;
        end
        function log(obj, T)
            obj.n = obj.n + numel(T);
            m = max(T);
            if m > obj.best
                obj.best = m;
                obj.trace(end+1,:) = [obj.n, m, toc(obj.t0)];
            end
        end
        function finish(obj)
            obj.trace(end+1,:) = [obj.n, obj.best, toc(obj.t0)];
        end
    end
end
